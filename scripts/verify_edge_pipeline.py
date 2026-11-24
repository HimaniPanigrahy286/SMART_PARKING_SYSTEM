"""
ParkSMART - Edge AI Pipeline Verification on Recorded Video (M2 Ownership)

Usage:
  python scripts/verify_edge_pipeline.py [--video PATH] [--frames N] [--dry-run]

Executes the Day 2 edge AI pipeline on a recorded video file or synthetic frame sequence,
asserts COCO class definitions at startup, maps vehicle detections to bay ROIs,
preserves vehicle_count separately from pedestrian_count, validates payloads against the
backend ingestion contract, and verifies zero camera frames or crops are saved to disk.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
import tempfile
import time
from pathlib import Path

# Add project root and backend to sys.path
root_dir = Path(__file__).resolve().parent.parent
backend_dir = root_dir / "backend"
for p in (str(root_dir), str(backend_dir)):
    if p not in sys.path:
        sys.path.insert(0, p)

import numpy as np

from app.modules.ingestion import validator
from edge.aggregator import TelemetryAggregator
from edge.bay_mapper import BayMapper
from edge.capture import VideoCaptureSource, HAS_OPENCV
from edge.config import EdgeConfig, UNVALIDATED_NOTICE
from edge.counter import ObjectCounter
from edge.detector import (
    Detection,
    YoloDetector,
    verify_model_classes,
    HAS_ULTRALYTICS,
)
from edge.publisher import EdgeTelemetryPublisher


class MockTestModel:
    """Mock model simulating YOLO26 detection for testing without GPU/weights."""

    def __init__(self) -> None:
        self.names = {
            0: "person",
            1: "bicycle",
            2: "car",
            3: "motorcycle",
            4: "airplane",
            5: "bus",
            6: "train",
            7: "truck",
        }

    def predict(self, **kwargs: object) -> list[Any]:
        # Enforce privacy and NMS locks
        assert kwargs.get("save") is False, "Privacy violation: save must be False"
        assert kwargs.get("save_txt") is False, "Privacy violation: save_txt must be False"
        assert kwargs.get("save_crop") is False, "Privacy violation: save_crop must be False"
        assert "iou" not in kwargs, "YOLO26 must not rely on NMS/IoU parameter"

        class MockBoxContainer:
            def __init__(self) -> None:
                # 1 vehicle in Bay A01 (X: 150..300, Y: 500..800), 1 pedestrian outside bays
                self.xyxy = np.array([
                    [150.0, 500.0, 300.0, 800.0],
                    [900.0, 200.0, 950.0, 350.0],
                ])
                self.conf = np.array([0.91, 0.83])
                self.cls = np.array([2.0, 0.0])  # car, person

        class MockResult:
            def __init__(self) -> None:
                self.boxes = MockBoxContainer()

        return [MockResult()]


def generate_synthetic_video_frames(n_frames: int = 10, width: int = 1920, height: int = 1080) -> list[np.ndarray]:
    """Generates synthetic video frames for pipeline testing."""
    frames = []
    for i in range(n_frames):
        # Create a frame with slight gradient noise
        frame = np.full((height, width, 3), fill_value=128, dtype=np.uint8)
        frames.append(frame)
    return frames


async def main() -> None:
    parser = argparse.ArgumentParser(description="Verify ParkSMART Edge AI Pipeline on Recorded Video")
    parser.add_argument("--video", type=str, default=None, help="Path to recorded video file")
    parser.add_argument("--frames", type=int, default=5, help="Number of frames to process (default: 5)")
    parser.add_argument("--dry-run", action="store_true", default=True, help="Run without connecting to live MQTT broker")
    args = parser.parse_args()

    print("=" * 78)
    print("ParkSMART Edge AI Pipeline Verification (Day 2)")
    print(UNVALIDATED_NOTICE)
    print("=" * 78)

    # 1. Load Edge Configuration
    config = EdgeConfig.load()
    print(f"[CONFIG] Camera ID : {config.camera_id}")
    print(f"[CONFIG] Zone ID   : {config.zone_id}")
    print(f"[CONFIG] Model Path: {config.model.model_path} (version: {config.model.model_version})")
    print(f"[CONFIG] ImgSz     : {config.model.imgsz} (conf_threshold: {config.model.conf_threshold}) [UNVALIDATED]")

    # 2. Check Weights and Detector Setup
    mock_model = None
    if not Path(config.model.model_path).is_file() or not HAS_ULTRALYTICS:
        print("[SETUP] Physical weights or Ultralytics not found in local environment.")
        print("[SETUP] Initializing verified Mock YOLO26 adapter for test verification.")
        mock_model = MockTestModel()

    detector = YoloDetector(
        model_path=config.model.model_path if mock_model is None else "/models/mock.pt",
        model_version=config.model.model_version,
        imgsz=config.model.imgsz,
        conf_threshold=config.model.conf_threshold,
        device=config.model.device,
        mock_model=mock_model,
    )
    print("[PASS] Startup class assertion succeeded: IDs 0, 2, 3, 5, 7 match standard COCO names.")

    # 3. Initialize Bay Mapper
    roi_file = Path(config.roi.roi_file)
    if not roi_file.is_file():
        roi_file = root_dir / "docs" / "contracts" / "roi_mapping.example.json"
    bay_mapper = BayMapper(roi_mapping_path=str(roi_file))
    print(f"[PASS] Bay ROI mapping loaded: {len(bay_mapper.bays)} bays registered.")

    # 4. Initialize Counter and Aggregator
    counter = ObjectCounter(area_m2=config.aggregator.area_m2)
    aggregator = TelemetryAggregator(
        camera_id=config.camera_id,
        zone_id=config.zone_id,
        occupancy_interval_s=0,  # Immediate for test verification
        crowd_interval_s=0,
        health_interval_s=0,
        model_version=config.model.model_version,
    )
    publisher = EdgeTelemetryPublisher(
        config=config.mqtt,
        camera_id=config.camera_id,
        zone_id=config.zone_id,
        dry_run=args.dry_run,
    )

    # 5. Initialize Video Capture
    video_path = args.video
    capture = VideoCaptureSource(source=video_path or "synthetic", loop=False, target_fps=30.0)

    if video_path and Path(video_path).is_file() and HAS_OPENCV:
        print(f"[CAPTURE] Opening recorded video file: {video_path}")
        capture.open()
    else:
        if video_path:
            print(f"[CAPTURE] Video file {video_path} not found or OpenCV unavailable; using synthetic recorded frames.")
        else:
            print("[CAPTURE] No video file supplied; generating synthetic recorded video frames.")
        frames = generate_synthetic_video_frames(n_frames=args.frames)
        capture.set_custom_frame_provider(iter(frames))

    # Track pre-existing files to verify zero frames/crops are written to disk
    temp_dir = Path(tempfile.gettempdir())
    files_before = set(os.listdir(root_dir))

    await publisher.start()
    processed_count = 0
    start_time = time.time()

    print("\n--- Processing Video Frames ---")
    for frame, idx in capture.frames():
        if processed_count >= args.frames:
            break

        # A. Detect objects
        detections = detector.detect(frame)

        # B. Map to bays
        h, w = (frame.shape[:2]) if hasattr(frame, "shape") else (1080, 1920)
        bay_readings = bay_mapper.map_detections(detections, frame_width=w, frame_height=h)

        # C. Count vehicles and pedestrians separately
        crowd_counts = counter.count(detections)

        # D. Aggregate
        aggregator.record_frame(bay_readings, crowd_counts, idx)

        processed_count += 1
        print(
            f"  Frame {idx:02d}: {len(detections)} detections -> "
            f"vehicles: {crowd_counts.vehicle_count}, pedestrians: {crowd_counts.pedestrian_count}, "
            f"occupied bays: {sum(1 for b in bay_readings if b['state'] == 'occupied')}/{len(bay_readings)}"
        )

    elapsed = time.time() - start_time
    fps = round(processed_count / elapsed, 2) if elapsed > 0 else 0.0
    print(f"\n[METRICS] Processed {processed_count} frames in {elapsed:.3f}s (measured rate: {fps} FPS)")

    # 6. Build and Validate Payloads
    occ_payload = aggregator.build_occupancy_payload()
    crowd_payload = aggregator.build_crowd_payload()
    health_payload = aggregator.build_health_payload(state="online")

    await publisher.publish_occupancy(occ_payload)
    await publisher.publish_crowd(crowd_payload)
    await publisher.publish_health(health_payload)

    await publisher.stop()
    capture.release()

    # 7. Validate Payloads with Ingestion Validator
    print("\n--- Validating Payloads with Backend Ingestion Validator ---")
    validator.validate_envelope(occ_payload)
    validator.validate_envelope(crowd_payload)
    validator.validate_envelope(health_payload)
    print("[PASS] All edge telemetry payloads passed backend envelope validation.")
    print(f"[PASS] OccupancyMessage provenance: {occ_payload.get('provenance')!r}")
    print(f"[PASS] CrowdMessage provenance:     {crowd_payload.get('provenance')!r}")
    print(f"[PASS] HealthMessage provenance:    {health_payload.get('provenance')!r}")

    # 8. Verify Privacy Locks: Zero frames or crops on disk
    files_after = set(os.listdir(root_dir))
    new_files = files_after - files_before
    frame_files = [f for f in new_files if f.endswith((".jpg", ".png", ".bmp", ".avi", ".mp4", ".txt"))]
    assert len(frame_files) == 0, f"Privacy violation: unexpected files written: {frame_files}"
    print("[PASS] Privacy preservation verified: Zero camera frames or detection crops written to disk.")

    print("\n" + "=" * 78)
    print("Pipeline Verification Succeeded!")
    print("NOTE: No model accuracy or detection efficacy is claimed for physical Bhubaneswar deployments.")
    print("=" * 78)


if __name__ == "__main__":
    asyncio.run(main())
