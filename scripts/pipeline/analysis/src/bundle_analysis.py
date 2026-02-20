import json
import re
from pathlib import Path
from typing import Optional, Dict, List, Any

import polars as pl

from src.config import PROCESSED_DIR, VARIANT_LABELS


def _extract_chart_data(html_path: Path) -> Optional[List[Dict[str, Any]]]:
    if not html_path.exists():
        return None

    content = html_path.read_text(encoding="utf-8")
    match = re.search(r"window\.chartData\s*=\s*(\[.*?\]);", content, re.DOTALL)
    if not match:
        return None

    try:
        return json.loads(match.group(1))
    except json.JSONDecodeError:
        return None


def _calculate_total_size(chart_data: List[Dict[str, Any]], size_type: str) -> int:
    total = 0
    for item in chart_data:
        if size_type in item:
            total += item[size_type]
    return total


def _extract_bundle_sizes(
    app_dir: Path,
    variant: str,
    runtime: str,
) -> Optional[Dict[str, Any]]:
    analyze_dir = app_dir / ".next" / "analyze"
    html_path = analyze_dir / f"{runtime}.html"

    chart_data = _extract_chart_data(html_path)
    if not chart_data:
        return None

    return {
        "variant": variant,
        "runtime": runtime,
        "statSize": _calculate_total_size(chart_data, "statSize"),
        "parsedSize": _calculate_total_size(chart_data, "parsedSize"),
        "gzipSize": _calculate_total_size(chart_data, "gzipSize"),
        "fileCount": len(chart_data),
    }


def _get_server_directory_size(app_dir: Path) -> int:
    server_dir = app_dir / ".next" / "server"
    if not server_dir.exists():
        return 0

    total_size = 0
    for file_path in server_dir.rglob("*"):
        if file_path.is_file():
            total_size += file_path.stat().st_size
    return total_size


def _count_server_files(app_dir: Path, pattern: str = "*.js") -> int:
    server_dir = app_dir / ".next" / "server"
    if not server_dir.exists():
        return 0
    return len(list(server_dir.rglob(pattern)))


def _get_prerendered_html_size(app_dir: Path) -> int:
    pages_dir = app_dir / ".next" / "server" / "pages"
    if not pages_dir.exists():
        return 0

    total_size = 0
    for html_file in pages_dir.rglob("*.html"):
        if html_file.stem not in ["404", "500"]:
            total_size += html_file.stat().st_size
    return total_size


def process_bundle_analysis(
    apps_dir: Optional[Path] = None,
    output_dir: Optional[Path] = None,
) -> Optional[Path]:
    if apps_dir is None:
        script_dir = Path(__file__).parent.parent.parent.parent.parent
        apps_dir = script_dir / "apps"

    output_dir = output_dir or PROCESSED_DIR

    variants = {
        "frontend-rsc": "rsc",
        "frontend-ssr": "ssr",
        "frontend-isr": "isr",
        "frontend-csr": "csr",
    }

    records = []

    for app_name, variant_id in variants.items():
        app_dir = apps_dir / app_name
        if not app_dir.exists():
            continue

        client_data = _extract_bundle_sizes(app_dir, variant_id, "client")
        server_data = _extract_bundle_sizes(app_dir, variant_id, "nodejs")

        server_dir_size = _get_server_directory_size(app_dir)
        server_js_count = _count_server_files(app_dir, "*.js")
        prerendered_size = _get_prerendered_html_size(app_dir)

        client_stat = client_data["statSize"] if client_data else 0
        client_parsed = client_data["parsedSize"] if client_data else 0
        client_gzip = client_data["gzipSize"] if client_data else 0
        client_files = client_data["fileCount"] if client_data else 0

        server_stat = server_data["statSize"] if server_data else 0
        server_parsed = server_data["parsedSize"] if server_data else 0
        server_gzip = server_data["gzipSize"] if server_data else 0
        server_files = server_data["fileCount"] if server_data else 0

        total_stat = client_stat + server_stat
        total_parsed = client_parsed + server_parsed
        total_gzip = client_gzip + server_gzip

        if total_stat > 0:
            client_pct = round(100 * client_stat / total_stat, 1)
            server_pct = round(100 * server_stat / total_stat, 1)
        else:
            client_pct = 0.0
            server_pct = 0.0

        record = {
            "variant": variant_id,
            "variantLabel": VARIANT_LABELS.get(variant_id, variant_id),
            "clientStatSize": client_stat,
            "clientParsedSize": client_parsed,
            "clientGzipSize": client_gzip,
            "clientFileCount": client_files,
            "serverStatSize": server_stat,
            "serverParsedSize": server_parsed,
            "serverGzipSize": server_gzip,
            "serverFileCount": server_files,
            "serverDirSize": server_dir_size,
            "serverJsFileCount": server_js_count,
            "prerenderedHtmlSize": prerendered_size,
            "totalStatSize": total_stat,
            "totalParsedSize": total_parsed,
            "totalGzipSize": total_gzip,
            "clientPercent": client_pct,
            "serverPercent": server_pct,
        }

        records.append(record)

    if not records:
        return None

    variant_order = ["rsc", "ssr", "isr", "csr"]

    ssr_record = next((r for r in records if r["variant"] == "ssr"), None)
    ssr_total_kb = round(ssr_record["totalStatSize"] / 1024, 2) if ssr_record else 0.0

    final_records = []
    for record in records:
        client_kb = round(record["clientStatSize"] / 1024, 2)
        server_kb = round(record["serverStatSize"] / 1024, 2)
        total_kb = round(record["totalStatSize"] / 1024, 2)
        prerendered_kb = round(record["prerenderedHtmlSize"] / 1024, 2)

        if record["variant"] == "ssr":
            vs_ssr = "baseline"
        else:
            if ssr_total_kb > 0:
                vs_ssr_pct = round((total_kb - ssr_total_kb) / ssr_total_kb * 100, 1)
                vs_ssr = f"+{vs_ssr_pct}%" if vs_ssr_pct > 0 else f"{vs_ssr_pct}%"
            else:
                vs_ssr = "0.0%"

        final_records.append({
            "variant": record["variant"],
            "variantLabel": record["variantLabel"],
            "clientKB": client_kb,
            "serverKB": server_kb,
            "totalKB": total_kb,
            "clientPercent": record["clientPercent"],
            "serverPercent": record["serverPercent"],
            "vsSSR": vs_ssr,
            "prerenderedHtmlKB": prerendered_kb,
            "clientGzipKB": round(record["clientGzipSize"] / 1024, 2),
            "serverGzipKB": round(record["serverGzipSize"] / 1024, 2),
        })

    df = pl.DataFrame(final_records)

    df = df.with_columns(
        pl.col("variant").map_elements(
            lambda x: variant_order.index(x) if x in variant_order else 999,
            return_dtype=pl.Int64
        ).alias("_sort_order")
    ).sort("_sort_order").drop("_sort_order")

    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / "bundle-sizes.csv"
    df.write_csv(output_path)

    return output_path
