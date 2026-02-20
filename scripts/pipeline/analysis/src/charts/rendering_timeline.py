from pathlib import Path
from typing import Optional

import pandas as pd
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches

from src.config import CHARTS_DIR, PROCESSED_DIR
from src.charts.theme import (
    COLORS,
    VARIANT_LABELS,
    VARIANT_ORDER,
    apply_thesis_style,
    save_figure,
)


def create_rendering_timeline_chart(
    network: str = "desktop",
    output_dir: Optional[Path] = None,
) -> Path:
    apply_thesis_style()
    output_dir = output_dir or CHARTS_DIR
    output_dir.mkdir(parents=True, exist_ok=True)

    results_path = PROCESSED_DIR / "results.csv"
    df = pd.read_csv(results_path)

    df_network = df[df["networkProfile"] == network]

    metrics = ["ttfb", "fcp", "lcp", "tti"]
    metric_labels = {
        "ttfb": "Server-TTFB",
        "fcp": "FCP",
        "lcp": "LCP",
        "tti": "TTI",
    }

    event_colors = {
        "ttfb": "#757575",  # Gray - server response
        "fcp": "#4FC3F7",   # Light blue - first paint
        "lcp": "#0288D1",   # Dark blue - largest content
        "tti": "#66BB6A",   # Green - interactive
    }

    fig, ax = plt.subplots(figsize=(14, 8))

    y_positions = {variant: i for i, variant in enumerate(reversed(VARIANT_ORDER))}
    y_labels = [VARIANT_LABELS[v] for v in reversed(VARIANT_ORDER)]

    for variant in VARIANT_ORDER:
        y_pos = y_positions[variant]
        variant_data = df_network[df_network["variant"] == variant]

        events = {}
        for metric in metrics:
            metric_row = variant_data[variant_data["metric"] == metric]
            if not metric_row.empty:
                events[metric] = metric_row["mean"].values[0]
            else:
                events[metric] = 0

        max_time = max(events.values())
        ax.plot([0, max_time], [y_pos, y_pos],
                color=COLORS[variant], linewidth=2, alpha=0.3, zorder=1)

        for metric in metrics:
            time = events[metric]
            ax.scatter(time, y_pos,
                      color=event_colors[metric],
                      s=150,
                      edgecolors="white",
                      linewidths=2,
                      zorder=3,
                      alpha=0.9)

            ax.annotate(f"{time:.1f}ms",
                       xy=(time, y_pos),
                       xytext=(0, 20),
                       textcoords="offset points",
                       ha="center",
                       fontsize=8,
                       bbox=dict(boxstyle="round,pad=0.3",
                                facecolor=event_colors[metric],
                                alpha=0.3,
                                edgecolor="none"))

        if variant == "csr":
            fcp_time = events["fcp"]
            lcp_time = events["lcp"]
            mid_point = (fcp_time + lcp_time) / 2

            ax.annotate("",
                       xy=(lcp_time, y_pos),
                       xytext=(fcp_time, y_pos),
                       arrowprops=dict(arrowstyle="<->",
                                     color="#E57373",
                                     lw=2,
                                     shrinkA=10,
                                     shrinkB=10))

            ax.annotate("API Fetch + Render",
                       xy=(mid_point, y_pos),
                       xytext=(0, -35),
                       textcoords="offset points",
                       ha="center",
                       fontsize=9,
                       color="#C62828",
                       weight="bold",
                       bbox=dict(boxstyle="round,pad=0.4",
                                facecolor="#FFCDD2",
                                alpha=0.8,
                                edgecolor="#C62828",
                                linewidth=1.5))

    ax.set_yticks(list(y_positions.values()))
    ax.set_yticklabels(y_labels)
    ax.set_xlabel("Time (ms)", fontsize=12, weight="bold")

    network_display = {
        "desktop": "Desktop",
        "mobile-4g": "Mobile 4G",
        "mobile-3g": "Mobile 3G",
    }.get(network, network.title())

    ax.set_title(f"Rendering Timeline Comparison ({network_display})",
                fontsize=14, weight="bold", pad=20)

    ax.grid(axis="x", alpha=0.3, linestyle="--", linewidth=0.5)
    ax.set_axisbelow(True)

    legend_elements = [
        mpatches.Patch(facecolor=event_colors["ttfb"],
                      edgecolor="white",
                      label="Server-TTFB"),
        mpatches.Patch(facecolor=event_colors["fcp"],
                      edgecolor="white",
                      label="FCP (First Paint)"),
        mpatches.Patch(facecolor=event_colors["lcp"],
                      edgecolor="white",
                      label="LCP (Largest Content)"),
        mpatches.Patch(facecolor=event_colors["tti"],
                      edgecolor="white",
                      label="TTI (Interactive)"),
    ]
    ax.legend(handles=legend_elements,
             loc="upper right",
             fontsize=10,
             framealpha=0.95)

    all_times = []
    for variant in VARIANT_ORDER:
        variant_data = df_network[df_network["variant"] == variant]
        for metric in metrics:
            metric_row = variant_data[variant_data["metric"] == metric]
            if not metric_row.empty:
                all_times.append(metric_row["mean"].values[0])

    if all_times:
        max_time = max(all_times)
        ax.set_xlim(-10, max_time * 1.05)

    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)

    plt.tight_layout()

    output_path = output_dir / f"rendering-timeline-{network}.png"
    save_figure(fig, str(output_path))

    return output_path
