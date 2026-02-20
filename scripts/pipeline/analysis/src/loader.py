import json
from pathlib import Path
from typing import Optional

import polars as pl

from src.config import RAW_DIR, ALL_METRICS
from src.models import MeasurementResult


def load_raw_json(raw_dir: Optional[Path] = None) -> list[MeasurementResult]:
    raw_dir = raw_dir or RAW_DIR
    results = []

    for json_file in sorted(raw_dir.glob("*-run-*.json")):
        if json_file.name.startswith("isr-state-"):
            continue
        with open(json_file) as f:
            data = json.load(f)
            results.append(MeasurementResult.model_validate(data))

    return results


def load_as_dataframe(raw_dir: Optional[Path] = None) -> pl.DataFrame:
    measurements = load_raw_json(raw_dir)

    if not measurements:
        return pl.DataFrame()

    records = []
    for m in measurements:
        record = {
            "variant": m.variant,
            "run": m.run,
            "networkProfile": m.networkProfile,
            "timestamp": m.timestamp,
            "url": m.url,
            "isRemote": m.isRemote or False,
        }
        for metric in ALL_METRICS:
            record[metric] = getattr(m.metrics, metric)
        records.append(record)

    return pl.DataFrame(records)
