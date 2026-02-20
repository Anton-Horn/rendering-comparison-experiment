from typing import Optional

import polars as pl

from src.config import HIGHER_IS_BETTER
from src.models import AggregatedResult, PairwiseComparison

class AnalysisResults:

    def __init__(
        self,
        aggregated: list[AggregatedResult],
        pairwise: list[PairwiseComparison],
        df: pl.DataFrame,
    ) -> None:
        self.aggregated = aggregated
        self.pairwise = pairwise
        self.df = df

    def get_winner(
        self,
        metric: str,
        network_profile: str,
    ) -> Optional[str]:
        candidates = [
            a for a in self.aggregated
            if a.metric == metric and a.networkProfile == network_profile
        ]

        if not candidates:
            return None

        if metric in HIGHER_IS_BETTER:
            return max(candidates, key=lambda x: x.stats.mean).variant
        else:
            return min(candidates, key=lambda x: x.stats.mean).variant
