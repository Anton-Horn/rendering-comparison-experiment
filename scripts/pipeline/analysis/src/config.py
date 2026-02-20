from pathlib import Path
from typing import Literal

EXPERIMENT_ROOT = Path(__file__).parent.parent.parent.parent.parent
RESULTS_DIR = EXPERIMENT_ROOT / "results" / "lighthouse"
RAW_DIR = RESULTS_DIR / "raw"
PROCESSED_DIR = RESULTS_DIR / "processed"
CHARTS_DIR = RESULTS_DIR / "charts"

VARIANTS = ("rsc", "ssr", "isr", "csr")
VariantName = Literal["rsc", "ssr", "isr", "csr"]

VARIANT_LABELS = {
    "rsc": "RSC Hybrid",
    "ssr": "Classic SSR",
    "isr": "SSG/ISR",
    "csr": "CSR",
}

NETWORK_PROFILES = ("desktop", "mobile-4g", "mobile-3g")
NetworkProfile = Literal["desktop", "mobile-4g", "mobile-3g"]

TIMING_METRICS = ("ttfb", "fcp", "lcp", "tti", "tbt", "speedIndex")
SCORE_METRICS = ("performanceScore", "seoScore")
STABILITY_METRICS = ("cls",)
ALL_METRICS = TIMING_METRICS + STABILITY_METRICS + SCORE_METRICS

MetricName = Literal[
    "ttfb", "fcp", "lcp", "tti", "tbt", "cls",
    "speedIndex", "performanceScore", "seoScore"
]

HIGHER_IS_BETTER = {"performanceScore", "seoScore"}

ALPHA = 0.05
MIN_SAMPLE_SIZE = 3
