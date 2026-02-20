import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createObjectCsvWriter } from 'csv-writer';
import { config } from '../config';
async function main() {
    const aggregatedPath = path.join(config.paths.lighthouse.processed, 'aggregated.json');
    const aggregated = JSON.parse(await readFile(aggregatedPath, 'utf8'));
    const comparisonPath = path.join(config.paths.lighthouse.processed, 'comparison.json');
    const comparisons = JSON.parse(await readFile(comparisonPath, 'utf8'));
    const outliersPath = path.join(config.paths.lighthouse.processed, 'outliers.json');
    const outliers = JSON.parse(await readFile(outliersPath, 'utf8'));
    const comparisonMap = new Map();
    comparisons.forEach(entry => {
        comparisonMap.set(`${entry.networkProfile}|${entry.metric}`, entry);
    });
    const outlierMap = new Map();
    outliers.forEach(entry => {
        const key = `${entry.networkProfile}|${entry.variant}|${entry.metric}`;
        const uniqueRuns = new Set(entry.outliers.map(outlier => outlier.run));
        outlierMap.set(key, uniqueRuns.size);
    });
    const csvWriter = createObjectCsvWriter({
        path: path.join(config.paths.lighthouse.processed, 'results.csv'),
        header: [
            { id: 'networkProfile', title: 'networkProfile' },
            { id: 'variant', title: 'variant' },
            { id: 'metric', title: 'metric' },
            { id: 'mean', title: 'mean' },
            { id: 'median', title: 'median' },
            { id: 'stdDev', title: 'stdDev' },
            { id: 'min', title: 'min' },
            { id: 'max', title: 'max' },
            { id: 'ciLow', title: 'ciLow' },
            { id: 'ciHigh', title: 'ciHigh' },
            { id: 'p25', title: 'p25' },
            { id: 'p75', title: 'p75' },
            { id: 'p95', title: 'p95' },
            { id: 'pValue', title: 'pValue' },
            { id: 'pValueAdjusted', title: 'pValueAdjusted' },
            { id: 'effectSize', title: 'effectSize' },
            { id: 'significant', title: 'significant' },
            { id: 'comparisonRef', title: 'comparisonRef' },
            { id: 'outlierCount', title: 'outlierCount' },
            { id: 'normalityPValue', title: 'normalityPValue' }
        ]
    });
    await csvWriter.writeRecords(aggregated.map(item => {
        const comparison = comparisonMap.get(`${item.networkProfile}|${item.metric}`);
        const anovaPValue = comparison?.anovaResult?.pValue;
        const normalityPValue = comparison?.normalityTests?.[item.variant]?.pValue;
        const winner = comparison?.winner;
        const pairwise = comparison?.pairwiseComparisons?.find(test => ((test.group1 === winner && test.group2 === item.variant) ||
            (test.group2 === winner && test.group1 === item.variant)));
        const outlierCount = outlierMap.get(`${item.networkProfile}|${item.variant}|${item.metric}`) ?? 0;
        return {
            networkProfile: item.networkProfile,
            variant: item.variant,
            metric: item.metric,
            mean: item.stats.mean,
            median: item.stats.median,
            stdDev: item.stats.stdDev,
            min: item.stats.min,
            max: item.stats.max,
            ciLow: item.stats.confidenceInterval[0],
            ciHigh: item.stats.confidenceInterval[1],
            p25: item.stats.percentiles.p25,
            p75: item.stats.percentiles.p75,
            p95: item.stats.percentiles.p95,
            pValue: anovaPValue,
            pValueAdjusted: pairwise?.pValueAdjusted,
            effectSize: pairwise?.effectSize,
            significant: pairwise?.significant,
            comparisonRef: pairwise ? 'vsWinner' : 'n/a',
            outlierCount,
            normalityPValue
        };
    }));
    console.log('Exported CSV results.');
}
main().catch(error => {
    console.error('CSV export failed:', error);
    process.exit(1);
});
