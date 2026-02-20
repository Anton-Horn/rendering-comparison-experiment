import json
from pathlib import Path

import numpy as np
import polars as pl
from scipy import stats

ISR_STATES = ("fresh", "stale", "miss")
ISR_METRICS = ("ttfb", "fcp", "lcp", "tti", "tbt", "cls", "speedIndex", "performanceScore")


def _descriptive_stats(values: np.ndarray) -> dict:
    n = len(values)
    if n == 0:
        return {
            "mean": 0.0, "median": 0.0, "stdDev": 0.0,
            "min": 0.0, "max": 0.0, "ciLow": 0.0, "ciHigh": 0.0,
            "p25": 0.0, "p75": 0.0, "p95": 0.0, "count": 0,
        }

    mean = float(np.mean(values))
    std = float(np.std(values, ddof=1)) if n > 1 else 0.0

    if n > 1 and std > 0:
        sem = std / np.sqrt(n)
        ci = stats.t.interval(0.95, n - 1, loc=mean, scale=sem)
        ci_low, ci_high = float(ci[0]), float(ci[1])
    else:
        ci_low, ci_high = mean, mean

    return {
        "mean": mean,
        "median": float(np.median(values)),
        "stdDev": std,
        "min": float(np.min(values)),
        "max": float(np.max(values)),
        "ciLow": ci_low,
        "ciHigh": ci_high,
        "p25": float(np.percentile(values, 25)),
        "p75": float(np.percentile(values, 75)),
        "p95": float(np.percentile(values, 95)),
        "count": int(n),
    }


def _load_isr_state_data(raw_dir: Path) -> pl.DataFrame:
    records = []
    for json_file in sorted(raw_dir.glob("isr-state-*-run-*.json")):
        with open(json_file) as f:
            data = json.load(f)

        metrics = data.get("metrics", {})
        record = {
            "state": data["state"],
            "run": data["run"],
            "timestamp": data.get("timestamp", ""),
        }
        for metric in ISR_METRICS:
            record[metric] = metrics.get(metric, 0.0)
        records.append(record)

    if not records:
        return pl.DataFrame()

    return pl.DataFrame(records)


def process_isr_states(raw_dir: Path, processed_dir: Path) -> None:
    df = _load_isr_state_data(raw_dir)

    if df.is_empty():
        print("  No ISR state data found.")
        return

    print(f"  Loaded {len(df)} ISR state measurements")

    results = []

    for metric in ISR_METRICS:
        for state in ISR_STATES:
            values = df.filter(pl.col("state") == state)[metric].to_numpy()
            if len(values) == 0:
                continue

            stats_dict = _descriptive_stats(values)
            results.append({
                "state": state,
                "metric": metric,
                **stats_dict,
            })

    results_df = pl.DataFrame(results)

    processed_dir.mkdir(parents=True, exist_ok=True)

    results_path = processed_dir / "isr-states.csv"
    results_df.write_csv(results_path)

    print(f"  -> {results_path}")
