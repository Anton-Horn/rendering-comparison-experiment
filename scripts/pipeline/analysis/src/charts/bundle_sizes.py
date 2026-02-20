from pathlib import Path
from typing import Optional

import matplotlib.pyplot as plt
import numpy as np
import polars as pl

from src.config import PROCESSED_DIR, CHARTS_DIR
from src.charts.theme import (
    VARIANT_ORDER,
    COLORS,
    apply_thesis_style,
    save_figure,
    FONT_SIZE_LABEL,
    FONT_SIZE_TICK,
    FONT_SIZE_TITLE,
)


def _load_bundle_data(processed_dir: Path) -> Optional[pl.DataFrame]:
    csv_path = processed_dir / "bundle-sizes.csv"
    if not csv_path.exists():
        return None
    return pl.read_csv(csv_path)


def create_bundle_comparison_chart(
    processed_dir: Optional[Path] = None,
    output_dir: Optional[Path] = None,
) -> Optional[Path]:
    apply_thesis_style()
    processed_dir = processed_dir or PROCESSED_DIR
    output_dir = output_dir or CHARTS_DIR
    output_dir.mkdir(parents=True, exist_ok=True)

    df = _load_bundle_data(processed_dir)
    if df is None:
        return None

    variants = [v for v in VARIANT_ORDER if v in df["variant"].to_list()]
    df = df.filter(pl.col("variant").is_in(variants))

    df = df.with_columns(
        pl.col("variant").map_elements(
            lambda x: VARIANT_ORDER.index(x) if x in VARIANT_ORDER else 999,
            return_dtype=pl.Int64
        ).alias("_order")
    ).sort("_order").drop("_order")

    labels = df["variantLabel"].to_list()
    client_kb = df["clientKB"].to_numpy()
    server_kb = df["serverKB"].to_numpy()
    total_kb = df["totalKB"].to_numpy()
    prerendered_kb = df["prerenderedHtmlKB"].to_numpy()

    variant_colors = [COLORS[v] for v in df["variant"].to_list()]

    fig, (ax_stack, ax_total) = plt.subplots(
        1, 2,
        figsize=(14, 5),
        gridspec_kw={"width_ratios": [3, 2], "wspace": 0.25},
    )

    y = np.arange(len(labels))
    bar_height = 0.6

    ax_stack.barh(
        y, client_kb, bar_height,
        label="Client Bundle",
        color=variant_colors,
        alpha=0.85,
        edgecolor="white",
        linewidth=1,
    )

    ax_stack.barh(
        y, server_kb, bar_height,
        left=client_kb,
        label="Server Bundle",
        color=variant_colors,
        alpha=0.45,
        edgecolor="white",
        linewidth=1,
        hatch="///",
    )

    for i in range(len(labels)):
        if client_kb[i] > 50:
            ax_stack.text(
                client_kb[i] / 2, y[i],
                f"{client_kb[i]:.0f}",
                ha="center", va="center",
                fontsize=FONT_SIZE_TICK, fontweight="bold",
                color="white",
            )

        if server_kb[i] > 50:
            ax_stack.text(
                client_kb[i] + server_kb[i] / 2, y[i],
                f"{server_kb[i]:.0f}",
                ha="center", va="center",
                fontsize=FONT_SIZE_TICK, fontweight="bold",
                color="#333333",
            )

        total = client_kb[i] + server_kb[i]
        ax_stack.text(
            total + max(total_kb) * 0.02, y[i],
            f"{total:.0f} KB",
            ha="left", va="center",
            fontsize=FONT_SIZE_TICK, fontweight="bold",
            color=variant_colors[i],
        )

        if prerendered_kb[i] > 1:
            ax_stack.text(
                total + max(total_kb) * 0.02, y[i] - 0.22,
                f"(+{prerendered_kb[i]:.0f} KB HTML)",
                ha="left", va="center",
                fontsize=FONT_SIZE_TICK - 2,
                fontstyle="italic",
                color="#666666",
            )

    ax_stack.set_yticks(y)
    ax_stack.set_yticklabels(labels, fontsize=FONT_SIZE_TICK)
    ax_stack.set_xlabel("Bundle Size (KB)", fontsize=FONT_SIZE_LABEL)
    ax_stack.set_title("Client/Server Distribution", fontsize=FONT_SIZE_TITLE)
    ax_stack.invert_yaxis()
    ax_stack.legend(loc="lower right", framealpha=0.95, fontsize=FONT_SIZE_TICK)
    ax_stack.set_xlim(0, max(total_kb) * 1.32)
    ax_stack.xaxis.grid(True, alpha=0.3)
    ax_stack.yaxis.grid(False)
    ax_stack.set_axisbelow(True)

    baseline_idx = next((i for i, v in enumerate(df["variant"].to_list()) if v == "ssr"), 0)
    baseline_size = total_kb[baseline_idx]

    pct_diff = ((total_kb - baseline_size) / baseline_size * 100)

    bars = ax_total.bar(
        y, total_kb,
        width=0.6,
        color=variant_colors,
        alpha=0.85,
        edgecolor="white",
        linewidth=1,
    )

    for i in range(len(labels)):
        ax_total.text(
            i, total_kb[i] + max(total_kb) * 0.02,
            f"{total_kb[i]:.0f} KB",
            ha="center", va="bottom",
            fontsize=FONT_SIZE_TICK, fontweight="bold",
            color=variant_colors[i],
        )

        if i != baseline_idx:
            sign = "+" if pct_diff[i] >= 0 else ""
            ax_total.text(
                i, total_kb[i] / 2,
                f"{sign}{pct_diff[i]:.0f}%",
                ha="center", va="center",
                fontsize=FONT_SIZE_TICK - 1, fontweight="bold",
                color="white",
            )
        else:
            ax_total.text(
                i, total_kb[i] / 2,
                "baseline",
                ha="center", va="center",
                fontsize=FONT_SIZE_TICK - 1, fontweight="bold",
                color="white",
                fontstyle="italic",
            )

    ax_total.axhline(
        baseline_size,
        color="#888888",
        linestyle="--",
        linewidth=1.5,
        alpha=0.6,
        zorder=0,
    )

    ax_total.set_xticks(y)
    ax_total.set_xticklabels(labels, fontsize=FONT_SIZE_TICK, rotation=0)
    ax_total.set_ylabel("Total Bundle Size (KB)", fontsize=FONT_SIZE_LABEL)
    ax_total.set_title("Total Bundle Comparison", fontsize=FONT_SIZE_TITLE)
    ax_total.set_ylim(0, max(total_kb) * 1.15)
    ax_total.yaxis.grid(True, alpha=0.3)
    ax_total.xaxis.grid(False)
    ax_total.set_axisbelow(True)

    fig.suptitle(
        "Next.js Bundle Size Analysis: Client + Server",
        fontsize=FONT_SIZE_TITLE + 1,
        fontweight="bold",
        y=0.98,
    )

    plt.tight_layout()

    output_path = output_dir / "bundle-sizes-comparison.png"
    save_figure(fig, str(output_path))
    return output_path


