from scipy import stats
import numpy as np
import polars as pl
from statsmodels.stats.multitest import multipletests

from src.config import (
    ALPHA,
    ALL_METRICS,
    NETWORK_PROFILES,
    VARIANTS,
)


def run_full_analysis(df: pl.DataFrame) -> tuple[pl.DataFrame, pl.DataFrame]:
    results = []
    pairwise_list = []

    for network in NETWORK_PROFILES:
        for metric in ALL_METRICS:
            subset = df.filter(pl.col("networkProfile") == network)

            groups = []
            for variant in VARIANTS:
                values = subset.filter(pl.col("variant") == variant)[metric].to_numpy()
                if len(values) > 0:
                    groups.append(values)

            kw_h, kw_p = (None, None)
            if len(groups) >= 2:
                kw_h, kw_p = stats.kruskal(*groups)
                kw_h = float(kw_h)
                kw_p = float(kw_p)

            for variant in VARIANTS:
                values = subset.filter(pl.col("variant") == variant)[metric].to_numpy()

                if len(values) == 0:
                    continue

                stats_dict = _descriptive_stats(values)
                results.append({
                    "networkProfile": network,
                    "variant": variant,
                    "metric": metric,
                    **stats_dict,
                    "normalityPValue": stats.shapiro(values).pvalue if len(values) >= 3 else None,
                    "kruskalWallisH": kw_h,
                    "kruskalWallisPValue": kw_p,
                })

            for i, v1 in enumerate(VARIANTS):
                for v2 in VARIANTS[i + 1:]:
                    a = subset.filter(pl.col("variant") == v1)[metric].to_numpy()
                    b = subset.filter(pl.col("variant") == v2)[metric].to_numpy()

                    if len(a) < 2 or len(b) < 2:
                        continue

                    if not _has_variance(a) and not _has_variance(b):
                        continue

                    u_stat, p_val = stats.mannwhitneyu(a, b, alternative='two-sided')

                    pairwise_list.append({
                        "networkProfile": network,
                        "metric": metric,
                        "group1": v1,
                        "group2": v2,
                        "statistic": float(u_stat),
                        "pValue": float(p_val),
                    })

    results_df = pl.DataFrame(results)
    pairwise_df = pl.DataFrame(pairwise_list)

    if len(pairwise_df) > 0:
        corrected_rows = []
        for network in NETWORK_PROFILES:
            for metric in ALL_METRICS:
                group = pairwise_df.filter(
                    (pl.col("networkProfile") == network) &
                    (pl.col("metric") == metric)
                )

                if len(group) == 0:
                    continue

                pvals = group["pValue"].to_numpy()
                reject, pvals_adj, _, _ = multipletests(pvals, alpha=ALPHA, method='bonferroni')

                group = group.with_columns([
                    pl.Series("pValueAdjusted", pvals_adj),
                    pl.Series("significant", reject),
                ])
                corrected_rows.append(group)

        pairwise_df = pl.concat(corrected_rows) if corrected_rows else pairwise_df
    else:
        pairwise_df = pairwise_df.with_columns([
            pl.lit(None).cast(pl.Float64).alias("pValueAdjusted"),
            pl.lit(None).cast(pl.Boolean).alias("significant"),
        ])

    return results_df, pairwise_df


def _descriptive_stats(values: np.ndarray) -> dict:
    n = len(values)

    if n == 0:
        return {
            "mean": 0.0,
            "median": 0.0,
            "stdDev": 0.0,
            "min": 0.0,
            "max": 0.0,
            "ciLow": 0.0,
            "ciHigh": 0.0,
            "p25": 0.0,
            "p75": 0.0,
            "p95": 0.0,
            "count": 0,
        }

    mean = float(np.mean(values))
    std = float(np.std(values, ddof=1)) if n > 1 else 0.0

    if n > 1 and std > 0:
        sem = std / np.sqrt(n)
        ci = stats.t.interval(0.95, n - 1, loc=mean, scale=sem)
        ci_low, ci_high = float(ci[0]), float(ci[1])
    else:
        ci_low, ci_high = mean, mean

    return {
        "mean": mean,
        "median": float(np.median(values)),
        "stdDev": std,
        "min": float(np.min(values)),
        "max": float(np.max(values)),
        "ciLow": ci_low,
        "ciHigh": ci_high,
        "p25": float(np.percentile(values, 25)),
        "p75": float(np.percentile(values, 75)),
        "p95": float(np.percentile(values, 95)),
        "count": int(n),
    }


def _has_variance(values: np.ndarray) -> bool:
    return len(values) >= 2 and np.std(values, ddof=1) > 1e-10
