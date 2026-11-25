"""
ParkSMART - Occupancy History Aggregation Worker Job (File 144 / M2 Ownership)

Responsibility:
Aggregates raw telemetry events and observations into standard hourly and 15-minute
occupancy aggregate time buckets (occupancy_aggregate / occupancy_history).
Computes mean occupancy percentage, vehicle counts, pedestrian counts, and preserves
data provenance (observed, simulated, mixed).
"""

from __future__ import annotations

import argparse
import asyncio
import logging
import sys
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import numpy as np

# Ensure project root in sys.path
root_dir = Path(__file__).resolve().parent.parent.parent.parent
backend_dir = root_dir / "backend"
for p in (str(root_dir), str(backend_dir)):
    if p not in sys.path:
        sys.path.insert(0, p)

logger = logging.getLogger("parksmart.workers.aggregation")


@dataclass
class AggregationBucket:
    """Represents an aggregated time bucket for a zone."""

    zone_id: str
    bucket_start: datetime
    bucket_end: datetime
    interval_min: int
    occupancy_pct: float
    vehicle_count: int
    pedestrian_count: int
    sample_count: int
    provenance: str  # "observed" | "simulated" | "mixed"

    def to_dict(self) -> dict[str, Any]:
        return {
            "zone_id": self.zone_id,
            "bucket_start": self.bucket_start.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "bucket_end": self.bucket_end.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "interval_min": self.interval_min,
            "occupancy_pct": round(float(self.occupancy_pct), 2),
            "vehicle_count": int(self.vehicle_count),
            "pedestrian_count": int(self.pedestrian_count),
            "sample_count": int(self.sample_count),
            "provenance": self.provenance,
        }


class AggregationStore:
    """In-memory thread-safe storage for aggregated history during runs/tests."""

    def __init__(self) -> None:
        # Key: (zone_id, bucket_start_iso, interval_min)
        self._aggregates: dict[tuple[str, str, int], AggregationBucket] = {}

    def upsert(self, bucket: AggregationBucket) -> None:
        key = (bucket.zone_id, bucket.bucket_start.strftime("%Y-%m-%dT%H:%M:%SZ"), bucket.interval_min)
        self._aggregates[key] = bucket

    def get_zone_history(
        self,
        zone_id: str | uuid.UUID,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
        interval_min: int = 60,
    ) -> list[AggregationBucket]:
        zid = str(uuid.UUID(str(zone_id)))
        results: list[AggregationBucket] = []
        for (z, bs, im), b in self._aggregates.items():
            if z == zid and im == interval_min:
                if start_time and b.bucket_start < start_time:
                    continue
                if end_time and b.bucket_end > end_time:
                    continue
                results.append(b)
        results.sort(key=lambda x: x.bucket_start)
        return results

    def clear(self) -> None:
        self._aggregates.clear()


# Default process-level store
_STORE = AggregationStore()


def get_aggregation_store() -> AggregationStore:
    return _STORE


def aggregate_raw_observations(
    observations: list[dict[str, Any]],
    interval_min: int = 60,
    default_zone_id: str | None = None,
) -> list[AggregationBucket]:
    """
    Groups raw observation events into time buckets of interval_min minutes.
    Computes occupancy percentage, vehicle count, pedestrian count, and provenance.
    """
    if not observations:
        return []

    interval_td = timedelta(minutes=interval_min)
    # Group by (zone_id, bucket_start)
    buckets_map: dict[tuple[str, datetime], list[dict[str, Any]]] = {}

    for obs in observations:
        zid = str(obs.get("zone_id") or default_zone_id or "00000000-0000-0000-0000-000000000000")
        raw_ts = obs.get("ts") or obs.get("observed_at") or obs.get("created_at")
        if isinstance(raw_ts, str):
            ts = datetime.fromisoformat(raw_ts.replace("Z", "+00:00"))
        elif isinstance(raw_ts, datetime):
            ts = raw_ts if raw_ts.tzinfo else raw_ts.replace(tzinfo=timezone.utc)
        else:
            continue

        ts_utc = ts.astimezone(timezone.utc)
        # Floor timestamp to interval boundary
        minute = (ts_utc.minute // interval_min) * interval_min
        bucket_start = ts_utc.replace(minute=minute, second=0, microsecond=0)

        key = (zid, bucket_start)
        if key not in buckets_map:
            buckets_map[key] = []
        buckets_map[key].append(obs)

    aggregated_buckets: list[AggregationBucket] = []

    for (zid, b_start), items in sorted(buckets_map.items()):
        b_end = b_start + interval_td

        # Extract occupancy fractions or states
        occ_samples: list[float] = []
        veh_samples: list[int] = []
        ped_samples: list[int] = []
        provenances: set[str] = set()

        for item in items:
            prov = item.get("provenance", "observed")
            provenances.add(prov)

            # Bays occupancy calculation if raw bays list provided
            if "bays" in item and isinstance(item["bays"], list):
                bays = item["bays"]
                if bays:
                    occ_count = sum(1 for b in bays if b.get("state") == "occupied")
                    occ_samples.append((occ_count / len(bays)) * 100.0)
            elif "occupancy_pct" in item:
                occ_samples.append(float(item["occupancy_pct"]))

            if "vehicle_count" in item:
                veh_samples.append(int(item["vehicle_count"]))
            if "pedestrian_count" in item:
                ped_samples.append(int(item["pedestrian_count"]))

        mean_occ = float(np.mean(occ_samples)) if occ_samples else 0.0
        mean_veh = int(round(float(np.mean(veh_samples)))) if veh_samples else 0
        mean_ped = int(round(float(np.mean(ped_samples)))) if ped_samples else 0

        # Provenance resolution
        if len(provenances) == 1:
            final_prov = next(iter(provenances))
        elif len(provenances) > 1:
            final_prov = "mixed"
        else:
            final_prov = "observed"

        bucket = AggregationBucket(
            zone_id=zid,
            bucket_start=b_start,
            bucket_end=b_end,
            interval_min=interval_min,
            occupancy_pct=round(mean_occ, 2),
            vehicle_count=mean_veh,
            pedestrian_count=mean_ped,
            sample_count=len(items),
            provenance=final_prov,
        )
        aggregated_buckets.append(bucket)

    return aggregated_buckets


def run_aggregation_job(
    raw_observations: list[dict[str, Any]] | None = None,
    interval_min: int = 60,
    store: AggregationStore | None = None,
) -> list[AggregationBucket]:
    """
    Executes the aggregation worker job.
    Saves aggregated buckets into the aggregation store.
    """
    target_store = store or _STORE
    observations = raw_observations or []
    buckets = aggregate_raw_observations(observations, interval_min=interval_min)

    for b in buckets:
        target_store.upsert(b)

    logger.info("Aggregation job completed: created %d buckets (interval=%d min)", len(buckets), interval_min)
    return buckets
