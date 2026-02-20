from pathlib import Path
from typing import Optional

import numpy as np
import matplotlib.pyplot as plt

from src.config import CHARTS_DIR
from src.charts.theme import (
    BAR_WIDTH,
    apply_thesis_style,
    save_figure,
    FONT_SIZE_TICK,
)

ISR_STATE_COLORS = {
    "fresh": "#E8A76C",   # light orange
    "stale": "#D55E00",   # ISR orange
    "miss":  "#8B3D00",   # dark orange
}

ISR_STATE_LABELS = {
    "fresh": "Fresh Hit",
    "stale": "Stale Hit",
    "miss":  "Cache Miss",
}

ISR_STATE_ORDER = ["fresh", "stale", "miss"]

CHART_METRICS = ("ttfb", "fcp", "lcp")
CHART_METRIC_LABELS = {"ttfb": "Server-TTFB", "fcp": "FCP", "lcp": "LCP"}


def create_isr_states_chart(
    raw_dir: Path,
    output_dir: Optional[Path] = None,
) -> Optional[Path]:
    import json

    output_dir = output_dir or CHARTS_DIR
    output_dir.mkdir(parents=True, exist_ok=True)

    state_data: dict[str, dict[str, list[float]]] = {
        state: {m: [] for m in CHART_METRICS}
        for state in ISR_STATE_ORDER
    }

    files = sorted(raw_dir.glob("isr-state-*-run-*.json"))
    if not files:
        return None

    for json_file in files:
        with open(json_file) as f:
            data = json.load(f)
        state = data.get("state")
        metrics = data.get("metrics", {})
        if state in state_data:
            for m in CHART_METRICS:
                if m in metrics:
                    state_data[state][m].append(metrics[m])

    if all(len(state_data[s]["ttfb"]) == 0 for s in ISR_STATE_ORDER):
        return None

    apply_thesis_style()

    metrics = list(CHART_METRICS)
    x = np.arange(len(metrics))

    fig, ax = plt.subplots(figsize=(10, 6))

    for i, state in enumerate(ISR_STATE_ORDER):
        means = []
        errors = []

        for metric in metrics:
            values = np.array(state_data[state][metric])
            if len(values) > 0:
                mean = float(np.mean(values))
                means.append(mean)
                if len(values) > 1:
                    std = float(np.std(values, ddof=1))
                    sem = std / np.sqrt(len(values))
                    from scipy import stats
                    ci = stats.t.interval(0.95, len(values) - 1, loc=mean, scale=sem)
                    error = (ci[1] - ci[0]) / 2
                    errors.append(error)
                else:
                    errors.append(0)
            else:
                means.append(0)
                errors.append(0)

        offset = (i - len(ISR_STATE_ORDER) / 2 + 0.5) * BAR_WIDTH
        ax.bar(
            x + offset,
            means,
            BAR_WIDTH,
            label=ISR_STATE_LABELS[state],
            color=ISR_STATE_COLORS[state],
            yerr=errors,
            capsize=3,
            error_kw={"linewidth": 1, "capthick": 1},
            edgecolor="white",
            linewidth=0.5,
        )

        for j, (mean, err) in enumerate(zip(means, errors)):
            if mean > 0:
                ax.text(
                    x[j] + offset,
                    mean + err + max(means) * 0.02,
                    f"{mean:.0f}",
                    ha="center",
                    va="bottom",
                    fontsize=FONT_SIZE_TICK - 1,
                    color="#333333",
                )

    ax.set_xlabel("Metric")
    ax.set_ylabel("Time (ms)")
    ax.set_title("ISR Cache State Comparison (Desktop)")
    ax.set_xticks(x)
    ax.set_xticklabels([CHART_METRIC_LABELS[m] for m in metrics])
    ax.legend(loc="upper left")
    ax.set_ylim(bottom=0)

    ax.yaxis.grid(True, alpha=0.3)
    ax.set_axisbelow(True)

    output_path = output_dir / "isr-states-comparison.png"
    save_figure(fig, str(output_path))

    print(f"  -> {output_path}")
    return output_path
