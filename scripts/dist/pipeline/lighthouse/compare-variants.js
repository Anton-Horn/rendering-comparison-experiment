import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';
import { calculateStatistics } from './statistics';
import { bonferroniCorrection, calculateCohenD, oneWayANOVA, shapiroWilkTest, welchTTest } from './statistical-tests';
import { ensureDir, writeJson } from '../utils';
const metricKeys = [
    'ttfb',
    'fcp',
    'lcp',
    'tti',
    'tbt',
    'cls',
    'speedIndex',
    'performanceScore',
    'seoScore'
];
async function loadRawResults() {
    const files = await readdir(config.paths.lighthouse.raw);
    const results = [];
    for (const file of files) {
        if (!file.endsWith('.json')) {
            continue;
        }
        const content = await readFile(path.join(config.paths.lighthouse.raw, file), 'utf8');
        results.push(JSON.parse(content));
    }
    return results;
}
function bucketize(results) {
    const buckets = new Map();
    for (const result of results) {
        const network = result.networkProfile;
        if (!buckets.has(network)) {
            buckets.set(network, new Map());
        }
        const networkBuckets = buckets.get(network);
        const key = result.variant;
        if (!networkBuckets.has(key)) {
            const bucket = {};
            for (const metric of metricKeys) {
                bucket[metric] = [];
            }
            networkBuckets.set(key, bucket);
        }
        const bucket = networkBuckets.get(key);
        bucket.ttfb.push(result.metrics.ttfb);
        bucket.fcp.push(result.metrics.fcp);
        bucket.lcp.push(result.metrics.lcp);
        bucket.tti.push(result.metrics.tti);
        bucket.tbt.push(result.metrics.tbt);
        bucket.cls.push(result.metrics.cls);
        bucket.speedIndex.push(result.metrics.speedIndex);
        bucket.performanceScore.push(result.metrics.performanceScore);
        bucket.seoScore.push(result.metrics.seoScore);
    }
    return buckets;
}
function buildAggregatedResults(buckets) {
    const aggregated = [];
    for (const [networkProfile, variantsMap] of buckets.entries()) {
        for (const [key, bucket] of variantsMap.entries()) {
            const variant = key;
            for (const metric of metricKeys) {
                aggregated.push({
                    networkProfile,
                    variant,
                    metric,
                    stats: calculateStatistics(bucket[metric])
                });
            }
        }
    }
    return aggregated;
}
function confidenceOverlap(a, b) {
    const [aLow, aHigh] = a.stats.confidenceInterval;
    const [bLow, bHigh] = b.stats.confidenceInterval;
    return aLow <= bHigh && bLow <= aHigh;
}
function interpretCohenD(value) {
    const magnitude = Math.abs(value);
    if (magnitude < 0.2) {
        return 'negligible';
    }
    if (magnitude < 0.5) {
        return 'small';
    }
    if (magnitude < 0.8) {
        return 'medium';
    }
    return 'large';
}
function extractVariantData(rawResults, metric, networkProfile) {
    const grouped = {};
    for (const result of rawResults) {
        if (result.networkProfile !== networkProfile) {
            continue;
        }
        const variant = result.variant;
        grouped[variant] = grouped[variant] || [];
        grouped[variant].push(result.metrics[metric]);
    }
    return grouped;
}
function compareVariants(aggregated, rawResults, networkProfile) {
    const comparisons = [];
    const metrics = [...new Set(aggregated.map(item => item.metric))];
    const higherIsBetter = new Set(['performanceScore', 'seoScore']);
    for (const metric of metrics) {
        const filtered = aggregated
            .filter(item => item.metric === metric)
            .sort((a, b) => {
            const direction = higherIsBetter.has(metric) ? -1 : 1;
            return direction * (a.stats.mean - b.stats.mean);
        });
        if (filtered.length === 0) {
            continue;
        }
        const baseline = filtered[0];
        const variantData = extractVariantData(rawResults, metric, networkProfile);
        const normalityTests = {};
        Object.entries(variantData).forEach(([variant, values]) => {
            normalityTests[variant] = shapiroWilkTest(values);
        });
        const anovaResult = oneWayANOVA(Object.values(variantData));
        const pairwiseTests = [];
        const variants = Object.keys(variantData);
        for (let i = 0; i < variants.length; i += 1) {
            for (let j = i + 1; j < variants.length; j += 1) {
                const group1 = variants[i];
                const group2 = variants[j];
                const values1 = variantData[group1];
                const values2 = variantData[group2];
                const test = welchTTest(values1, values2);
                const effectSize = calculateCohenD(values1, values2);
                pairwiseTests.push({
                    ...test,
                    group1,
                    group2,
                    effectSize,
                    effectSizeInterpretation: interpretCohenD(effectSize)
                });
            }
        }
        const correctedPValues = bonferroniCorrection(pairwiseTests.map(test => test.pValue));
        pairwiseTests.forEach((test, index) => {
            const adjusted = correctedPValues[index];
            test.pValueAdjusted = adjusted;
            test.significant = adjusted < test.alpha;
        });
        const comparison = filtered.map(item => {
            const percentSlower = higherIsBetter.has(metric)
                ? ((baseline.stats.mean - item.stats.mean) / baseline.stats.mean * 100).toFixed(1)
                : ((item.stats.mean - baseline.stats.mean) / baseline.stats.mean * 100).toFixed(1);
            const matchingTest = pairwiseTests.find(test => ((test.group1 === baseline.variant && test.group2 === item.variant) ||
                (test.group1 === item.variant && test.group2 === baseline.variant)));
            return {
                variant: item.variant,
                mean: item.stats.mean,
                percentSlower,
                confidenceOverlap: confidenceOverlap(baseline, item),
                pValue: matchingTest?.pValue,
                pValueAdjusted: matchingTest?.pValueAdjusted,
                effectSize: matchingTest?.effectSize,
                effectSizeInterpretation: matchingTest?.effectSizeInterpretation,
                significant: matchingTest?.significant
            };
        });
        comparisons.push({
            networkProfile,
            metric,
            winner: baseline.variant,
            comparisons: comparison,
            anovaResult,
            normalityTests,
            pairwiseComparisons: pairwiseTests
        });
    }
    return comparisons;
}
async function main() {
    await ensureDir(config.paths.lighthouse.processed);
    const rawResults = await loadRawResults();
    const buckets = bucketize(rawResults);
    const aggregated = buildAggregatedResults(buckets);
    const comparisons = [];
    for (const networkProfile of config.networkProfiles) {
        const aggregatedForNetwork = aggregated.filter(entry => entry.networkProfile === networkProfile);
        const rawForNetwork = rawResults.filter(result => result.networkProfile === networkProfile);
        comparisons.push(...compareVariants(aggregatedForNetwork, rawForNetwork, networkProfile));
    }
    await writeJson(path.join(config.paths.lighthouse.processed, 'aggregated.json'), aggregated);
    await writeJson(path.join(config.paths.lighthouse.processed, 'comparison.json'), comparisons);
    console.log(`Aggregated ${aggregated.length} metrics and wrote comparisons.`);
}
main().catch(error => {
    console.error('Comparison analysis failed:', error);
    process.exit(1);
});
