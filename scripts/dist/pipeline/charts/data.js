import { VARIANTS } from './types';
export function getMean(aggregated, variant, metric, networkProfile) {
    const item = aggregated.find(entry => entry.variant === variant && entry.metric === metric && entry.networkProfile === networkProfile);
    return item ? item.stats.mean : 0;
}
export function getStats(aggregated, variant, metric, networkProfile) {
    return aggregated.find(entry => entry.variant === variant && entry.metric === metric && entry.networkProfile === networkProfile)?.stats ?? null;
}
export function getRawMetricValues(rawResults, variant, metric, networkProfile) {
    return rawResults
        .filter(result => result.variant === variant && result.networkProfile === networkProfile)
        .map(result => result.metrics[metric]);
}
export function getSampleSize(rawResults, variant, networkProfile) {
    return rawResults.filter(result => result.variant === variant && result.networkProfile === networkProfile).length;
}
export function getSampleSizeByVariant(rawResults, networkProfile) {
    return VARIANTS.reduce((acc, variant) => {
        acc[variant] = getSampleSize(rawResults, variant, networkProfile);
        return acc;
    }, {});
}
export function getComparisonWinner(comparisons, metric, networkProfile) {
    return comparisons.find((entry) => entry.metric === metric && entry.networkProfile === networkProfile)?.winner ?? null;
}
