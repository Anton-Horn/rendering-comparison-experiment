import { VARIANTS } from '../types';
function formatPValue(value) {
    if (value === undefined || Number.isNaN(value)) {
        return 'n/a';
    }
    if (value < 0.001) {
        return '<0.001';
    }
    return value.toFixed(3);
}
function categoryColor(value) {
    if (value === undefined || Number.isNaN(value)) {
        return '#ecf0f1';
    }
    if (value < 0.001) {
        return '#2ecc71';
    }
    if (value < 0.01) {
        return '#27ae60';
    }
    if (value < 0.05) {
        return '#f39c12';
    }
    return '#e74c3c';
}
function pairKey(a, b) {
    return [a, b].sort().join('|');
}
export const processedSignificanceMatrixSpec = {
    fileName: 'significance-matrix-lcp.png',
    async render({ browser, ctx, theme, renderChart }) {
        const metrics = [
            { key: 'ttfb', title: 'TTFB' },
            { key: 'fcp', title: 'FCP' },
            { key: 'lcp', title: 'LCP' },
            { key: 'tti', title: 'TTI' }
        ];
        const networks = Array.from(new Set(ctx.comparisons.map(entry => entry.networkProfile)));
        const network = (networks.includes(ctx.primaryNetwork) ? ctx.primaryNetwork : networks[0]);
        if (!network) {
            return;
        }
        for (const metric of metrics) {
            const comparison = ctx.comparisons.find(entry => entry.metric === metric.key && entry.networkProfile === network);
            if (!comparison?.pairwiseComparisons?.length) {
                console.warn(`Skipping significance matrix: missing pairwiseComparisons for ${metric.key} (${network}).`);
                continue;
            }
            const lookup = new Map();
            comparison.pairwiseComparisons.forEach(test => {
                if (!test.group1 || !test.group2) {
                    return;
                }
                if (Number.isFinite(test.pValueAdjusted)) {
                    lookup.set(pairKey(test.group1, test.group2), test.pValueAdjusted);
                }
            });
            const matrixValues = [];
            const matrixLabels = VARIANTS.map(v => v.toUpperCase());
            for (const rowVariant of VARIANTS) {
                const row = [];
                for (const colVariant of VARIANTS) {
                    if (rowVariant === colVariant) {
                        row.push(null);
                        continue;
                    }
                    const p = lookup.get(pairKey(rowVariant, colVariant));
                    row.push(Number.isFinite(p) ? p : null);
                }
                matrixValues.push(row);
            }
            const flatPoints = [];
            for (let y = 0; y < VARIANTS.length; y += 1) {
                for (let x = 0; x < VARIANTS.length; x += 1) {
                    flatPoints.push({ x, y, value: matrixValues[y][x] });
                }
            }
            const plugins = {
                legend: { display: false },
                title: { display: true, text: `Pairwise Significance Matrix (${metric.title})`, color: theme.textColor },
                subtitle: {
                    display: true,
                    text: `p adj (Bonferroni), network=${network}`,
                    font: { size: 12, style: 'italic', family: theme.fontFamily },
                    color: theme.subtitleColor,
                    padding: { bottom: 8 }
                }
            };
            const chartConfig = {
                type: 'scatter',
                data: {
                    datasets: [
                        {
                            label: 'p-values',
                            data: flatPoints.map(point => ({ x: point.x, y: point.y })),
                            pointRadius: 22,
                            pointHoverRadius: 22,
                            backgroundColor: flatPoints.map(point => categoryColor(point.value ?? undefined)),
                            borderColor: '#dfe6e9',
                            borderWidth: 1
                        }
                    ]
                },
                options: {
                    plugins,
                    scales: {
                        x: {
                            type: 'linear',
                            min: -0.5,
                            max: VARIANTS.length - 0.5,
                            ticks: {
                                stepSize: 1,
                                color: theme.textColor,
                                callback: (value) => {
                                    const index = Number(value);
                                    return Number.isInteger(index) ? matrixLabels[index] : '';
                                }
                            },
                            grid: { display: false },
                            title: { display: true, text: 'Compared Against', color: theme.textColor }
                        },
                        y: {
                            type: 'linear',
                            min: -0.5,
                            max: VARIANTS.length - 0.5,
                            reverse: true,
                            ticks: {
                                stepSize: 1,
                                color: theme.textColor,
                                callback: (value) => {
                                    const index = Number(value);
                                    return Number.isInteger(index) ? matrixLabels[index] : '';
                                }
                            },
                            grid: { display: false },
                            title: { display: true, text: 'Variant', color: theme.textColor }
                        }
                    }
                }
            };
            const labelTexts = flatPoints.map(point => {
                if (point.x === point.y) {
                    return '—';
                }
                return formatPValue(point.value ?? undefined);
            });
            chartConfig.options.plugins = {
                ...chartConfig.options.plugins,
                matrixLabels: {
                    texts: labelTexts,
                    fontSize: 11,
                    color: '#1f2d3d'
                }
            };
            await renderChart(browser, `significance-matrix-${metric.key}.png`, chartConfig);
        }
    }
};
