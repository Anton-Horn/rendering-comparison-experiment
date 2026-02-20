import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';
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
function quantile(sorted, q) {
    const position = (sorted.length - 1) * q;
    const base = Math.floor(position);
    const rest = position - base;
    if (sorted[base + 1] !== undefined) {
        return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
}
function detectOutliersIqr(entries) {
    if (entries.length < 4) {
        return [];
    }
    const sortedValues = entries.map(entry => entry.value).sort((a, b) => a - b);
    const q1 = quantile(sortedValues, 0.25);
    const q3 = quantile(sortedValues, 0.75);
    const iqr = q3 - q1;
    const lower = q1 - 1.5 * iqr;
    const upper = q3 + 1.5 * iqr;
    return entries.filter(entry => entry.value < lower || entry.value > upper);
}
function detectOutliersZScore(entries) {
    if (entries.length < 3) {
        return [];
    }
    const mean = entries.reduce((sum, entry) => sum + entry.value, 0) / entries.length;
    const variance = entries.reduce((sum, entry) => sum + Math.pow(entry.value - mean, 2), 0) / entries.length;
    const stdDev = Math.sqrt(variance);
    if (stdDev === 0) {
        return [];
    }
    return entries
        .map(entry => ({ ...entry, zscore: (entry.value - mean) / stdDev }))
        .filter(entry => Math.abs(entry.zscore) > 3);
}
function groupEntries(results) {
    const grouped = new Map();
    for (const result of results) {
        const key = `${result.networkProfile}|${result.variant}`;
        if (!grouped.has(key)) {
            const metricsMap = new Map();
            metricKeys.forEach(metric => metricsMap.set(metric, []));
            grouped.set(key, { networkProfile: result.networkProfile, variant: result.variant, metrics: metricsMap });
        }
        const metricMap = grouped.get(key).metrics;
        metricKeys.forEach(metric => {
            metricMap.get(metric).push({ value: result.metrics[metric], run: result.run });
        });
    }
    return grouped;
}
function generateOutlierReport(rawResults) {
    const grouped = groupEntries(rawResults);
    const reports = [];
    for (const entry of grouped.values()) {
        const { networkProfile, variant, metrics: metricsMap } = entry;
        for (const metric of metricKeys) {
            const entries = metricsMap.get(metric) || [];
            const outlierMap = new Map();
            const iqrOutliers = detectOutliersIqr(entries);
            iqrOutliers.forEach(outlier => {
                outlierMap.set(outlier.run, {
                    value: outlier.value,
                    run: outlier.run,
                    method: 'IQR'
                });
            });
            const zOutliers = detectOutliersZScore(entries);
            zOutliers.forEach(outlier => {
                const existing = outlierMap.get(outlier.run);
                if (existing) {
                    existing.method = 'IQR+Z-score';
                    existing.zscore = outlier.zscore;
                }
                else {
                    outlierMap.set(outlier.run, {
                        value: outlier.value,
                        run: outlier.run,
                        method: 'Z-score',
                        zscore: outlier.zscore
                    });
                }
            });
            reports.push({
                networkProfile,
                variant,
                metric,
                outliers: Array.from(outlierMap.values())
            });
        }
    }
    return reports;
}
async function main() {
    await ensureDir(config.paths.lighthouse.processed);
    const rawResults = await loadRawResults();
    const report = generateOutlierReport(rawResults);
    await writeJson(path.join(config.paths.lighthouse.processed, 'outliers.json'), report);
    console.log(`Outlier report generated (${report.length} metric groups).`);
}
main().catch(error => {
    console.error('Outlier detection failed:', error);
    process.exit(1);
});
