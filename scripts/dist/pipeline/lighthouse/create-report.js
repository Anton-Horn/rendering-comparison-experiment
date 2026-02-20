import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';
function formatNumber(value) {
    if (value == null || Number.isNaN(value)) {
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
    const aggregatedPath = path.join(config.paths.lighthouse.processed, 'aggregated.json');
    const comparisonPath = path.join(config.paths.lighthouse.processed, 'comparison.json');
    const outliersPath = path.join(config.paths.lighthouse.processed, 'outliers.json');
    const aggregated = JSON.parse(await readFile(aggregatedPath, 'utf8'));
    const comparisons = JSON.parse(await readFile(comparisonPath, 'utf8'));
    const outliers = JSON.parse(await readFile(outliersPath, 'utf8'));
    const metrics = [...new Set(aggregated.map(item => item.metric))];
    const networks = [...new Set(aggregated.map(item => item.networkProfile))];
    const lines = [];
    lines.push('# Experiment Report');
    lines.push('');
    lines.push('## Executive Summary');
    lines.push('');
    const summaryRows = comparisons.map(entry => [
        entry.networkProfile,
        entry.metric,
        entry.winner,
        formatNumber(entry.anovaResult?.pValue)
    ]);
    lines.push(renderTable(['Network', 'Metric', 'Winner', 'ANOVA p-value'], summaryRows));
    lines.push('');
    lines.push('## Descriptive Statistics');
    for (const network of networks) {
        lines.push('');
        lines.push(`### Network: ${network}`);
        for (const metric of metrics) {
            const comparison = comparisons.find(entry => entry.metric === metric && entry.networkProfile === network);
            if (!comparison) {
                continue;
            }
            lines.push('');
            lines.push(`#### ${metric.toUpperCase()}`);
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
    }
    lines.push('');
    lines.push('## Normality Tests (Shapiro-Wilk)');
    for (const network of networks) {
        lines.push('');
        lines.push(`### Network: ${network}`);
        for (const metric of metrics) {
            const comparison = comparisons.find(entry => entry.metric === metric && entry.networkProfile === network);
            if (!comparison?.normalityTests) {
                continue;
            }
            lines.push('');
            lines.push(`#### ${metric.toUpperCase()}`);
            const rows = Object.entries(comparison.normalityTests).map(([variant, test]) => [
                variant,
                formatNumber(test.statistic),
                formatNumber(test.pValue),
                test.significant ? 'non-normal' : 'normal-ish'
            ]);
            lines.push(renderTable(['Variant', 'W', 'p-value', 'Conclusion'], rows));
        }
    }
    lines.push('');
    lines.push('## Outlier Summary');
    const outlierRows = outliers.map(entry => [
        entry.networkProfile,
        entry.metric,
        entry.variant,
        String(new Set(entry.outliers.map(outlier => outlier.run)).size)
    ]);
    lines.push(renderTable(['Network', 'Metric', 'Variant', 'Outlier Runs'], outlierRows));
    lines.push('');
    lines.push('## Bundle Analysis');
    lines.push('Bundle analysis is performed via @next/bundle-analyzer and is inspected via the generated HTML reports in each Next.js app build output.');
    lines.push('Run `bun run analyze:bundles` to generate and open the analyzer reports for client and server bundles.');
    const outputPath = path.join(config.paths.lighthouse.processed, 'report.md');
    await writeFile(outputPath, lines.join('\n'));
    console.log(`Report written to ${outputPath}`);
}
main().catch(error => {
    console.error('Report generation failed:', error);
    process.exit(1);
});
