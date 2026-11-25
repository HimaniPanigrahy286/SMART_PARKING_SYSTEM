"""
ParkSMART - Forecasting Model Evaluation (File 111 / M2 Ownership)

Responsibility:
Evaluates forecasting baseline models without temporal data leakage:
- Temporal train/test splitting and rolling walk-forward cross-validation.
- Computes standard error metrics: MAE, RMSE, MAPE, and Prediction Interval Coverage.
- Never allows future target observations to leak into model fitting or feature sets.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

import numpy as np

from app.modules.forecast.baselines import ForecastPoint, parse_to_utc

logger = logging.getLogger("parksmart.forecast.evaluation")


def temporal_train_test_split(
    records: list[dict[str, Any]],
    cutoff_time: datetime | str,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Splits time-series records strictly by timestamp cutoff without leakage.
    Train: strictly before cutoff_time.
    Test: at or after cutoff_time.
    """
    cutoff = parse_to_utc(cutoff_time)
    train: list[dict[str, Any]] = []
    test: list[dict[str, Any]] = []

    for r in records:
        raw_ts = r.get("bucket_start") or r.get("ts")
        if not raw_ts:
            continue
        ts = parse_to_utc(raw_ts)
        if ts < cutoff:
            train.append(r)
        else:
            test.append(r)

    train.sort(key=lambda x: parse_to_utc(x.get("bucket_start") or x.get("ts")))
    test.sort(key=lambda x: parse_to_utc(x.get("bucket_start") or x.get("ts")))
    return train, test


def compute_mae(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    """Computes Mean Absolute Error."""
    if len(y_true) == 0:
        return 0.0
    return float(np.mean(np.abs(y_true - y_pred)))


def compute_rmse(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    """Computes Root Mean Square Error."""
    if len(y_true) == 0:
        return 0.0
    return float(np.sqrt(np.mean((y_true - y_pred) ** 2)))


def compute_mape(y_true: np.ndarray, y_pred: np.ndarray, epsilon: float = 1.0) -> float:
    """
    Computes Mean Absolute Percentage Error (MAPE).
    Uses epsilon in denominator to avoid division by zero when actual occupancy is 0%.
    """
    if len(y_true) == 0:
        return 0.0
    denom = np.maximum(np.abs(y_true), epsilon)
    return float(np.mean(np.abs((y_true - y_pred) / denom)) * 100.0)


def compute_interval_coverage(
    y_true: np.ndarray,
    lower_bounds: np.ndarray,
    upper_bounds: np.ndarray,
) -> float:
    """Computes empirical coverage ratio: fraction of actuals inside [lower, upper]."""
    if len(y_true) == 0:
        return 0.0
    covered = (y_true >= lower_bounds) & (y_true <= upper_bounds)
    return float(np.mean(covered))


def evaluate_predictions(
    actuals: list[float],
    forecasts: list[ForecastPoint],
) -> dict[str, float]:
    """
    Computes full evaluation metrics dictionary between actual values and ForecastPoints.
    """
    if not actuals or not forecasts:
        return {"mae": 0.0, "rmse": 0.0, "mape": 0.0, "coverage": 0.0, "count": 0.0}

    n = min(len(actuals), len(forecasts))
    y_true = np.array(actuals[:n], dtype=float)
    y_pred = np.array([f.mean for f in forecasts[:n]], dtype=float)

    # Uncertainty bounds
    lowers = np.array([f.lower if f.lower is not None else f.mean for f in forecasts[:n]], dtype=float)
    uppers = np.array([f.upper if f.upper is not None else f.mean for f in forecasts[:n]], dtype=float)

    mae_val = round(compute_mae(y_true, y_pred), 3)
    rmse_val = round(compute_rmse(y_true, y_pred), 3)
    mape_val = round(compute_mape(y_true, y_pred), 3)
    cov_val = round(compute_interval_coverage(y_true, lowers, uppers), 3)

    return {
        "mae": mae_val,
        "rmse": rmse_val,
        "mape": mape_val,
        "coverage": cov_val,
        "count": float(n),
    }


def evaluate_baseline_model(
    model: Any,
    train_records: list[dict[str, Any]],
    test_records: list[dict[str, Any]],
    target_metric: str = "occupancy_pct",
) -> dict[str, float]:
    """
    Fits model strictly on train_records, predicts timestamps from test_records,
    and returns evaluation metrics.
    """
    # Fit strictly on train
    model.fit(train_records)

    test_timestamps = [r.get("bucket_start") or r.get("ts") for r in test_records]
    actuals = [float(r[target_metric]) for r in test_records if target_metric in r]

    predictions = model.predict(test_timestamps)
    return evaluate_predictions(actuals, predictions)
