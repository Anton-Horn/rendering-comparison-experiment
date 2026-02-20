from pathlib import Path
from typing import Optional

import polars as pl

from src.config import RAW_DIR, VARIANTS, NETWORK_PROFILES, ALL_METRICS, MIN_SAMPLE_SIZE
from src.loader import load_as_dataframe, load_raw_json


class ValidationError(Exception):
    pass


def run_validation(raw_dir: Optional[Path] = None) -> bool:
    raw_dir = raw_dir or RAW_DIR
    errors = []

    json_files = list(raw_dir.glob("*-run-*.json"))
    if not json_files:
        print(f"No JSON files found in {raw_dir}")
        return False

    try:
        measurements = load_raw_json(raw_dir)
    except Exception as e:
        print(f"Failed to parse measurement files: {e}")
        return False

    for m in measurements:
        for metric in ALL_METRICS:
            value = getattr(m.metrics, metric)
            if value < 0:
                errors.append(f"Negative value {value} for {metric} in {m.variant} run {m.run}")

    if errors:
        print("ERRORS:")
        for err in errors:
            print(f"  - {err}")
        print("Validation FAILED")
        return False

    df = load_as_dataframe(raw_dir)

    if df.is_empty():
        print("No data to validate")
        return False

    counts = df.group_by(["variant", "networkProfile"]).agg(pl.len().alias("count"))

    for row in counts.iter_rows(named=True):
        count = row["count"]
        variant = row["variant"]
        network = row["networkProfile"]

        if count < MIN_SAMPLE_SIZE:
            errors.append(f"Insufficient runs for {variant}/{network}: {count} < {MIN_SAMPLE_SIZE}")

    if errors:
        print("ERRORS:")
        for err in errors:
            print(f"  - {err}")
        print("Validation FAILED")
        return False

    print("Validation PASSED")
    return True
