import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';
function formatNumber(value) {
    if (value === undefined || Number.isNaN(value)) {
        return 'n/a';
    }
    return value.toFixed(2);
}
function renderTable(headers, rows) {
    const lines = [
        `| ${headers.join(' | ')} |`,
        `| ${headers.map(() => '---').join(' | ')} |`,
        ...rows.map(row => `| ${row.join(' | ')} |`)
    ];
    return lines.join('\n');
}
async function main() {
    const aggregatedPath = path.join(config.paths.processed, 'aggregated.json');
    const comparisonPath = path.join(config.paths.processed, 'comparison.json');
    const outliersPath = path.join(config.paths.processed, 'outliers.json');
    const bundleDataPath = path.resolve('results/bundle-analysis.json');
    const aggregated = JSON.parse(await readFile(aggregatedPath, 'utf8'));
    const comparisons = JSON.parse(await readFile(comparisonPath, 'utf8'));
    const outliers = JSON.parse(await readFile(outliersPath, 'utf8'));
    const bundleData = JSON.parse(await readFile(bundleDataPath, 'utf8'));
    const metrics = [...new Set(aggregated.map(item => item.metric))];
    const lines = [];
    lines.push('# Experiment Report');
    lines.push('');
    lines.push('## Executive Summary');
    lines.push('');
    const summaryRows = comparisons.map(entry => [
        entry.metric,
        entry.winner,
        formatNumber(entry.anovaResult?.pValue)
    ]);
    lines.push(renderTable(['Metric', 'Winner', 'ANOVA p-value'], summaryRows));
    lines.push('');
    lines.push('## Descriptive Statistics');
    for (const metric of metrics) {
        const comparison = comparisons.find(entry => entry.metric === metric);
        if (!comparison) {
            continue;
        }
        lines.push('');
        lines.push(`### ${metric.toUpperCase()}`);
        const rows = comparison.comparisons.map(item => [
            item.variant,
            formatNumber(item.mean),
            item.percentSlower,
            formatNumber(item.pValueAdjusted),
            formatNumber(item.effectSize),
            item.effectSizeInterpretation ?? 'n/a',
            item.significant ? 'yes' : 'no'
        ]);
        lines.push(renderTable(['Variant', 'Mean', '% Slower', 'p adj (vs winner)', "Cohen's d", 'Effect', 'Significant'], rows));
        lines.push('');
        if (comparison.anovaResult) {
            lines.push(`ANOVA: F=${formatNumber(comparison.anovaResult.statistic)}, p=${formatNumber(comparison.anovaResult.pValue)}`);
        }
    }
    lines.push('');
    lines.push('## Normality Tests (Shapiro-Wilk)');
    for (const metric of metrics) {
        const comparison = comparisons.find(entry => entry.metric === metric);
        if (!comparison?.normalityTests) {
            continue;
        }
        lines.push('');
        lines.push(`### ${metric.toUpperCase()}`);
        const rows = Object.entries(comparison.normalityTests).map(([variant, test]) => [
            variant,
            formatNumber(test.statistic),
            formatNumber(test.pValue),
            test.significant ? 'non-normal' : 'normal-ish'
        ]);
        lines.push(renderTable(['Variant', 'W', 'p-value', 'Conclusion'], rows));
    }
    lines.push('');
    lines.push('## Outlier Summary');
    const outlierRows = outliers.map(entry => [
        entry.metric,
        entry.variant,
        String(new Set(entry.outliers.map(outlier => outlier.run)).size)
    ]);
    lines.push(renderTable(['Metric', 'Variant', 'Outlier Runs'], outlierRows));
    lines.push('');
    lines.push('## Bundle Size Analysis');
    const bundleRows = bundleData.map(bundle => [
        bundle.variant,
        formatNumber(bundle.totalSize / 1024),
        formatNumber(bundle.jsSize / 1024),
        formatNumber(bundle.cssSize / 1024),
        formatNumber(bundle.imageSize / 1024)
    ]);
    lines.push(renderTable(['Variant', 'Total (KB)', 'JS (KB)', 'CSS (KB)', 'Images (KB)'], bundleRows));
    const outputPath = path.join('results', 'report.md');
    await writeFile(outputPath, lines.join('\n'));
    console.log(`Report written to ${outputPath}`);
}
main().catch(error => {
    console.error('Report generation failed:', error);
    process.exit(1);
});
