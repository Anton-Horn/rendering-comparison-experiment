from typing import Optional
from pydantic import BaseModel, Field

from src.config import NetworkProfile, VariantName, MetricName


class Metrics(BaseModel):
    ttfb: float
    fcp: float
    lcp: float
    tti: float
    tbt: float
    cls: float
    speedIndex: float
    performanceScore: float
    seoScore: float


class MeasurementResult(BaseModel):
    variant: str
    run: int
    networkProfile: NetworkProfile
    timestamp: str
    url: str
    isRemote: Optional[bool] = False
    metrics: Metrics


class Statistics(BaseModel):
    mean: float
    median: float
    stdDev: float
    min: float
    max: float
    ciLow: float = Field(description="95% confidence interval lower bound")
    ciHigh: float = Field(description="95% confidence interval upper bound")
    p25: float
    p75: float
    p95: float = Field(description="95th percentile (tail latency)")
    count: int


class PairwiseComparison(BaseModel):
    networkProfile: NetworkProfile
    metric: str
    group1: str
    group2: str
    statistic: float
    pValue: float
    pValueAdjusted: Optional[float] = None
    significant: bool


class AggregatedResult(BaseModel):
    networkProfile: NetworkProfile
    variant: str
    metric: str
    stats: Statistics
    pValue: Optional[float] = None
    pValueAdjusted: Optional[float] = None
    significant: Optional[bool] = None
    normalityPValue: Optional[float] = None
    kruskalWallisH: Optional[float] = None
    kruskalWallisPValue: Optional[float] = None
