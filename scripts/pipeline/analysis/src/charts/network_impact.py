from pathlib import Path
from typing import Optional

import numpy as np
import matplotlib.pyplot as plt

from src.config import CHARTS_DIR, NETWORK_PROFILES
from src.comparison import AnalysisResults
from src.charts.theme import (
    COLORS,
    VARIANT_LABELS,
    VARIANT_ORDER,
    METRIC_LABELS,
    NETWORK_LABELS,
    BAR_WIDTH,
    apply_thesis_style,
    save_figure,
)


def create_network_impact_chart(
    results: AnalysisResults,
    metric: str,
    output_dir: Optional[Path] = None,
) -> Path:
    apply_thesis_style()
    output_dir = output_dir or CHARTS_DIR
    output_dir.mkdir(parents=True, exist_ok=True)

    networks = list(NETWORK_PROFILES)
    x = np.arange(len(networks))

    fig, ax = plt.subplots(figsize=(10, 6))

    for i, variant in enumerate(VARIANT_ORDER):
        means = []
        errors = []

        for network in networks:
            agg = next(
                (a for a in results.aggregated
                 if a.variant == variant
                 and a.metric == metric
                 and a.networkProfile == network),
                None
            )

            if agg:
                means.append(agg.stats.mean)
                error = (agg.stats.ciHigh - agg.stats.ciLow) / 2
                errors.append(error)
            else:
                means.append(0)
                errors.append(0)

        offset = (i - len(VARIANT_ORDER) / 2 + 0.5) * BAR_WIDTH
        ax.bar(
            x + offset,
            means,
            BAR_WIDTH,
            label=VARIANT_LABELS[variant],
            color=COLORS[variant],
            yerr=errors,
            capsize=3,
            error_kw={"linewidth": 1, "capthick": 1},
        )

    ax.set_xlabel("Network Profile")
    ax.set_ylabel(f"{METRIC_LABELS[metric]} (ms)")
    ax.set_title(f"{METRIC_LABELS[metric]} Across Network Conditions")
    ax.set_xticks(x)
    ax.set_xticklabels([NETWORK_LABELS[n] for n in networks])
    ax.legend(loc="best")
    ax.set_ylim(bottom=0)
    ax.yaxis.grid(True, alpha=0.3)
    ax.set_axisbelow(True)

    output_path = output_dir / f"network-impact-{metric}.png"
    save_figure(fig, str(output_path))

    return output_path


def create_network_impact_charts(
    results: AnalysisResults,
    output_dir: Optional[Path] = None,
) -> list[Path]:
    output_dir = output_dir or CHARTS_DIR

    paths = []

    for metric in ["ttfb", "fcp", "lcp", "tti"]:
        paths.append(create_network_impact_chart(results, metric, output_dir))

    return paths
