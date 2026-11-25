"""
Unit Tests for ParkSMART Forecasting Baselines and Evaluation (File 208 / M2 Ownership)

Verifies:
1. HistoricAverageBaseline: Grouped day-hour averages, 90% prediction intervals.
2. PersistenceBaseline: 7-day lookback persistence predictions.
3. No data leakage: temporal_train_test_split strictly enforces training before cutoff.
4. Evaluation metrics: MAE, RMSE, MAPE, and Prediction Interval Coverage calculation.
"""

from __future__ import annotations

import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys

# Ensure backend and root directory in sys.path
root_dir = Path(__file__).resolve().parent.parent.parent.parent
backend_dir = root_dir / "backend"
for p in (str(root_dir), str(backend_dir)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.modules.forecast.baselines import (
    ForecastPoint,
    HistoricAverageBaseline,
    PersistenceBaseline,
)
from app.modules.forecast.evaluation import (
    compute_interval_coverage,
    compute_mae,
    compute_mape,
    compute_rmse,
    evaluate_baseline_model,
    evaluate_predictions,
    temporal_train_test_split,
)
from simulator.generate_history import generate_hourly_zone_history


class TestForecastingBaselines(unittest.TestCase):
    """Tests for forecasting baseline models and evaluation metrics."""

    def setUp(self) -> None:
        self.zone_id = "a1a1a1a1-1111-4111-8111-111111111111"
        # Generate 4 weeks of deterministic hourly data for testing
        self.history = generate_hourly_zone_history(
            zone_id=self.zone_id,
            profile_name="commercial_core",
            weeks=4,
            seed=42,
        )

    def test_historic_average_baseline_fit_and_predict(self) -> None:
        """HistoricAverageBaseline correctly fits grouped diurnal statistics and predicts intervals."""
        model = HistoricAverageBaseline(target_metric="occupancy_pct")
        model.fit(self.history)

        self.assertTrue(model._is_fitted)
        self.assertGreater(model.fitted_days, 25.0)

        # Generate predictions for the next 24 hours
        start_ts = datetime.now(timezone.utc)
        target_ts = [(start_ts + timedelta(hours=i)).strftime("%Y-%m-%dT%H:%M:%SZ") for i in range(24)]

        predictions = model.predict(target_ts, confidence_level=0.90)
        self.assertEqual(len(predictions), 24)

        for p in predictions:
            self.assertIsInstance(p, ForecastPoint)
            self.assertTrue(p.target_ts.endswith("Z"))
            self.assertGreaterEqual(p.mean, 0.0)
            self.assertLessEqual(p.mean, 100.0)
            self.assertIsNotNone(p.lower)
            self.assertIsNotNone(p.upper)
            self.assertLessEqual(p.lower, p.mean)
            self.assertGreaterEqual(p.upper, p.mean)

    def test_persistence_baseline_fit_and_predict(self) -> None:
        """PersistenceBaseline projects values from matching hour 7 days prior."""
        model = PersistenceBaseline(target_metric="occupancy_pct")
        model.fit(self.history)

        self.assertTrue(model._is_fitted)
        # Target timestamps 1 day after end of history
        last_ts = datetime.fromisoformat(self.history[-1]["bucket_start"].replace("Z", "+00:00"))
        targets = [(last_ts + timedelta(hours=i + 1)).strftime("%Y-%m-%dT%H:%M:%SZ") for i in range(12)]

        predictions = model.predict(targets)
        self.assertEqual(len(predictions), 12)
        for p in predictions:
            self.assertGreaterEqual(p.mean, 0.0)
            self.assertLessEqual(p.mean, 100.0)

    def test_temporal_train_test_split_no_leakage(self) -> None:
        """Temporal split strictly partitions history with zero future data leakage."""
        cutoff = datetime(2026, 11, 15, 0, 0, 0, tzinfo=timezone.utc)
        train, test = temporal_train_test_split(self.history, cutoff)

        self.assertGreater(len(train), 0)
        self.assertGreater(len(test), 0)
        self.assertEqual(len(train) + len(test), len(self.history))

        # Assert no record in train has timestamp >= cutoff
        for r in train:
            r_ts = datetime.fromisoformat(r["bucket_start"].replace("Z", "+00:00"))
            self.assertLess(r_ts, cutoff, "Data leakage detected: train record has timestamp >= cutoff!")

        # Assert all records in test have timestamp >= cutoff
        for r in test:
            r_ts = datetime.fromisoformat(r["bucket_start"].replace("Z", "+00:00"))
            self.assertGreaterEqual(r_ts, cutoff)

    def test_evaluation_metrics_calculation(self) -> None:
        """Verifies MAE, RMSE, MAPE, and coverage calculation on test predictions."""
        # Split 3 weeks train, 1 week test
        cutoff = datetime.fromisoformat(self.history[504]["bucket_start"].replace("Z", "+00:00"))
        train, test = temporal_train_test_split(self.history, cutoff)

        model = HistoricAverageBaseline(target_metric="occupancy_pct")
        metrics = evaluate_baseline_model(model, train, test, target_metric="occupancy_pct")

        self.assertIn("mae", metrics)
        self.assertIn("rmse", metrics)
        self.assertIn("mape", metrics)
        self.assertIn("coverage", metrics)

        self.assertGreaterEqual(metrics["mae"], 0.0)
        self.assertGreaterEqual(metrics["rmse"], metrics["mae"])  # Mathematical property: RMSE >= MAE
        self.assertGreaterEqual(metrics["coverage"], 0.65)  # Should achieve high coverage for 90% interval


if __name__ == "__main__":
    unittest.main()
