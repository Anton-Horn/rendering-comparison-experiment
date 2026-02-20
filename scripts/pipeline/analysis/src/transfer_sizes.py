import json
from pathlib import Path
from typing import Optional

import polars as pl

from src.config import RAW_DIR, PROCESSED_DIR, VARIANT_LABELS


def process_transfer_sizes(
    raw_dir: Optional[Path] = None,
    output_dir: Optional[Path] = None,
) -> Optional[Path]:
    raw_dir = raw_dir or RAW_DIR
    output_dir = output_dir or PROCESSED_DIR

    json_path = raw_dir / "transfer-sizes.json"
    if not json_path.exists():
        return None

    with open(json_path) as f:
        data = json.load(f)

    records = []
    for entry in data:
        records.append({
            "variant": entry["variant"],
            "variantLabel": VARIANT_LABELS.get(entry["variant"], entry["variant"]),
            "htmlSize": entry["htmlSize"],
            "jsTotalSize": entry["jsTotalSize"],
            "cssTotalSize": entry["cssTotalSize"],
            "totalSize": entry["totalSize"],
            "jsToHtmlRatio": round(entry["jsToHtmlRatio"], 2),
            "jsFileCount": entry["jsFileCount"],
            "cssFileCount": entry["cssFileCount"],
            "contentInHtml": entry["contentInHtml"],
        })

    df = pl.DataFrame(records)
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / "transfer-sizes.csv"
    df.write_csv(output_path)

    return output_path
