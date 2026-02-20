import json
from pathlib import Path
from typing import Optional

import matplotlib.pyplot as plt
import matplotlib.ticker as ticker
import numpy as np

from src.config import RAW_DIR, CHARTS_DIR
from src.charts.theme import (
    VARIANT_LABELS,
    VARIANT_ORDER,
    COLORS,
    apply_thesis_style,
    save_figure,
    FONT_SIZE_LABEL,
    FONT_SIZE_TICK,
)

RESOURCE_COLORS = {
    "html": "#4C72B0",
    "js": "#DD8452",
    "css": "#55A868",
}


def _load_transfer_data(raw_dir: Path) -> Optional[dict]:
    json_path = raw_dir / "transfer-sizes.json"
    if not json_path.exists():
        return None
    with open(json_path) as f:
        data = json.load(f)
    return {entry["variant"]: entry for entry in data}


def create_transfer_size_chart(
    raw_dir: Optional[Path] = None,
    output_dir: Optional[Path] = None,
) -> Optional[Path]:
    apply_thesis_style()
    raw_dir = raw_dir or RAW_DIR
    output_dir = output_dir or CHARTS_DIR
    output_dir.mkdir(parents=True, exist_ok=True)

    data = _load_transfer_data(raw_dir)
    if not data:
        return None

    variants = [v for v in VARIANT_ORDER if v in data]
    labels = [VARIANT_LABELS[v] for v in variants]

    html_kb = [data[v]["htmlSize"] / 1024 for v in variants]
    js_kb = [data[v]["jsTotalSize"] / 1024 for v in variants]
    css_kb = [data[v]["cssTotalSize"] / 1024 for v in variants]
    ratios = [data[v]["jsToHtmlRatio"] for v in variants]
    content_flags = [data[v]["contentInHtml"] for v in variants]

    fig, (ax_comp, ax_ratio) = plt.subplots(
        1, 2,
        figsize=(14, 4.5),
        gridspec_kw={"width_ratios": [3, 2], "wspace": 0.15},
    )

    y = np.arange(len(variants))
    bar_height = 0.55

    ax_comp.barh(
        y, html_kb, bar_height,
        label="HTML", color=RESOURCE_COLORS["html"],
        edgecolor="white", linewidth=0.5,
    )
    ax_comp.barh(
        y, js_kb, bar_height, left=html_kb,
        label="JavaScript", color=RESOURCE_COLORS["js"],
        edgecolor="white", linewidth=0.5,
    )
    left_for_css = [h + j for h, j in zip(html_kb, js_kb)]
    ax_comp.barh(
        y, css_kb, bar_height, left=left_for_css,
        label="CSS", color=RESOURCE_COLORS["css"],
        edgecolor="white", linewidth=0.5,
    )

    max_total = max(h + j + c for h, j, c in zip(html_kb, js_kb, css_kb))

    for i in range(len(variants)):
        if html_kb[i] > 20:
            ax_comp.text(
                html_kb[i] / 2, y[i],
                f"{html_kb[i]:.1f}",
                ha="center", va="center",
                fontsize=FONT_SIZE_TICK - 1, fontweight="bold", color="white",
            )
        else:
            ax_comp.annotate(
                f"{html_kb[i]:.1f}",
                xy=(html_kb[i] / 2, y[i] - bar_height / 2),
                xytext=(html_kb[i] / 2, y[i] - bar_height / 2 - 0.15),
                ha="center", va="top",
                fontsize=FONT_SIZE_TICK - 1, fontweight="bold",
                color=RESOURCE_COLORS["html"],
                arrowprops=dict(arrowstyle="-", color=RESOURCE_COLORS["html"],
                                lw=0.8),
            )

        ax_comp.text(
            html_kb[i] + js_kb[i] / 2, y[i],
            f"{js_kb[i]:.1f}",
            ha="center", va="center",
            fontsize=FONT_SIZE_TICK - 1, fontweight="bold", color="white",
        )

        total = html_kb[i] + js_kb[i] + css_kb[i]
        content_label = "server-rendered" if content_flags[i] else "shell only"
        ax_comp.text(
            total + max_total * 0.015, y[i] - 0.05,
            f"{total:.0f} KB",
            ha="left", va="center",
            fontsize=FONT_SIZE_TICK, fontweight="bold", color="#333333",
        )
        ax_comp.text(
            total + max_total * 0.015, y[i] + 0.22,
            content_label,
            ha="left", va="center",
            fontsize=FONT_SIZE_TICK - 2,
            fontstyle="italic",
            color="#666666",
        )

    ax_comp.set_yticks(y)
    ax_comp.set_yticklabels(labels)
    ax_comp.set_xlabel("Size (KB)")
    ax_comp.set_title("Resource Composition")
    ax_comp.invert_yaxis()
    ax_comp.legend(loc="lower right", framealpha=0.9)
    ax_comp.set_xlim(0, max_total * 1.28)
    ax_comp.xaxis.grid(True, alpha=0.3)
    ax_comp.yaxis.grid(False)
    ax_comp.set_axisbelow(True)

    variant_colors = [COLORS[v] for v in variants]

    ax_ratio.set_xscale("log")

    for i in range(len(variants)):
        ax_ratio.hlines(
            y[i], 1, ratios[i],
            colors=variant_colors[i], linewidth=2.5, alpha=0.7,
        )

    ax_ratio.scatter(
        ratios, y,
        color=variant_colors, s=120, zorder=5,
        edgecolors="white", linewidth=1.5,
    )

    for i in range(len(variants)):
        ax_ratio.text(
            ratios[i] * 1.25, y[i],
            f"{ratios[i]:.1f}x",
            ha="left", va="center",
            fontsize=FONT_SIZE_TICK, fontweight="bold",
            color=variant_colors[i],
        )

    ax_ratio.set_yticks(y)
    ax_ratio.set_yticklabels([])
    ax_ratio.set_xlabel("JS / HTML Ratio (log scale)")
    ax_ratio.set_title("JavaScript-to-HTML Ratio")
    ax_ratio.invert_yaxis()

    ax_ratio.set_xlim(1, max(ratios) * 3)
    ax_ratio.xaxis.set_major_formatter(ticker.ScalarFormatter())
    ax_ratio.xaxis.set_major_locator(ticker.LogLocator(base=10, numticks=10))
    ax_ratio.xaxis.set_minor_formatter(ticker.NullFormatter())
    ax_ratio.xaxis.grid(True, alpha=0.3, which="major")
    ax_ratio.xaxis.grid(True, alpha=0.15, which="minor")
    ax_ratio.yaxis.grid(False)
    ax_ratio.set_axisbelow(True)

    fig.suptitle(
        "Transfer Size Analysis: HTML vs JavaScript Payload",
        fontsize=14, fontweight="bold", y=1.02,
    )
    fig.tight_layout()

    output_path = output_dir / "transfer-sizes.png"
    save_figure(fig, str(output_path))
    return output_path
