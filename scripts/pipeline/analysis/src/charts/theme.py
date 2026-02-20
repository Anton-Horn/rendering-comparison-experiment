import matplotlib.pyplot as plt
import matplotlib as mpl

COLORS = {
    "rsc": "#0072B2",
    "ssr": "#009E73",
    "isr": "#D55E00",
    "csr": "#CC79A7",
}

VARIANT_LABELS = {
    "rsc": "RSC Hybrid",
    "ssr": "Classic SSR",
    "isr": "SSG/ISR",
    "csr": "CSR",
}

VARIANT_ORDER = ["rsc", "ssr", "isr", "csr"]

NETWORK_LABELS = {
    "desktop": "Desktop",
    "mobile-4g": "4G Mobile",
    "mobile-3g": "3G Mobile",
}

METRIC_LABELS = {
    "ttfb": "Server-TTFB",
    "fcp": "FCP",
    "lcp": "LCP",
    "tti": "TTI",
    "tbt": "TBT",
    "cls": "CLS",
    "speedIndex": "Speed Index",
    "performanceScore": "Performance",
    "seoScore": "SEO",
}

FIGURE_DPI = 150
FIGURE_FORMAT = "png"
FONT_SIZE_TITLE = 14
FONT_SIZE_LABEL = 12
FONT_SIZE_TICK = 10
FONT_SIZE_LEGEND = 10

BAR_WIDTH = 0.2


def apply_thesis_style() -> None:
    plt.style.use("seaborn-v0_8-whitegrid")

    mpl.rcParams.update({
        "figure.dpi": FIGURE_DPI,
        "figure.figsize": (10, 6),
        "figure.facecolor": "white",

        "font.family": "sans-serif",
        "font.sans-serif": ["Arial", "DejaVu Sans", "Helvetica"],
        "font.size": FONT_SIZE_TICK,

        "axes.titlesize": FONT_SIZE_TITLE,
        "axes.labelsize": FONT_SIZE_LABEL,
        "axes.titleweight": "bold",
        "axes.edgecolor": "#333333",
        "axes.linewidth": 0.8,
        "axes.grid": True,
        "axes.axisbelow": True,

        "grid.alpha": 0.3,
        "grid.linestyle": "-",
        "grid.linewidth": 0.5,

        "xtick.labelsize": FONT_SIZE_TICK,
        "ytick.labelsize": FONT_SIZE_TICK,

        "legend.fontsize": FONT_SIZE_LEGEND,
        "legend.framealpha": 0.9,
        "legend.edgecolor": "#cccccc",

        "savefig.dpi": FIGURE_DPI,
        "savefig.format": FIGURE_FORMAT,
        "savefig.bbox": "tight",
        "savefig.pad_inches": 0.1,
    })


def save_figure(
    fig: plt.Figure,
    path: str,
    dpi: int = FIGURE_DPI,
) -> None:
    fig.savefig(
        path,
        dpi=dpi,
        bbox_inches="tight",
        facecolor="white",
        edgecolor="none",
    )
    plt.close(fig)
