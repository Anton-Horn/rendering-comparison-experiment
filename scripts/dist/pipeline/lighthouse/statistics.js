import { calculatePower as calculatePowerInternal } from './statistical-tests';
export function calculateStatistics(values) {
    if (values.length === 0) {
        throw new Error('No measurements provided for statistics calculation.');
    }
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    const mean = sorted.reduce((sum, value) => sum + value, 0) / n;
    const median = n % 2 === 0
        ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
        : sorted[Math.floor(n / 2)];
    const variance = sorted.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / n;
    const stdDev = Math.sqrt(variance);
    const standardError = stdDev / Math.sqrt(n);
    const marginOfError = 1.96 * standardError;
    const p25 = sorted[Math.floor(n * 0.25)];
    const p75 = sorted[Math.floor(n * 0.75)];
    const p95 = sorted[Math.floor(n * 0.95)];
    return {
        mean,
        median,
        stdDev,
        min: sorted[0],
        max: sorted[n - 1],
        confidenceInterval: [mean - marginOfError, mean + marginOfError],
        percentiles: { p25, p75, p95 }
    };
}
export const calculatePower = calculatePowerInternal;
