import path from 'node:path';
import { VARIANTS } from '../types';
import { getRawMetricValues, getSampleSizeByVariant } from '../data';
import { formatSampleSizeSubtitle, fileExists } from '../utils';
export const lcpBoxplotSpec = {
    fileName: 'lcp-boxplot.png',
    async render({ browser, ctx, theme, renderChart }) {
        const sampleSizes = getSampleSizeByVariant(ctx.rawResults, ctx.primaryNetwork);
        const sampleSubtitle = `${formatSampleSizeSubtitle(sampleSizes, [...VARIANTS])} | network=${ctx.primaryNetwork}`;
        const comparison = ctx.comparisons.find(entry => entry.metric === 'lcp' && entry.networkProfile === ctx.primaryNetwork);
        const boxplotPluginPath = path.resolve('node_modules/@sgratzl/chartjs-chart-boxplot/build/index.umd.min.js');
        if (!comparison || !(await fileExists(boxplotPluginPath))) {
            console.warn('Skipping box plot: missing comparison data or box plot plugin.');
            return;
        }
        const significanceComparisons = comparison.comparisons.map(item => ({
            winner: comparison.winner,
            variant: item.variant,
            pValueAdjusted: item.pValueAdjusted
        }));
        const plugins = {
            legend: { position: 'top' },
            title: { display: true, text: 'LCP Box Plot', color: theme.textColor },
            subtitle: {
                display: true,
                text: sampleSubtitle,
                font: { size: 12, style: 'italic', family: theme.fontFamily },
                color: theme.subtitleColor,
                padding: { bottom: 8 }
            },
            significance: {
                winner: comparison.winner,
                comparisons: significanceComparisons
            }
        };
        const chartConfig = {
            type: 'boxplot',
            data: {
                labels: VARIANTS.map(variant => variant.toUpperCase()),
                datasets: [
                    {
                        label: 'LCP Distribution',
                        data: VARIANTS.map(variant => getRawMetricValues(ctx.rawResults, variant, 'lcp', ctx.primaryNetwork)),
                        backgroundColor: VARIANTS.map(variant => theme.colors[variant]),
                        borderColor: VARIANTS.map(variant => theme.colors[variant])
                    }
                ]
            },
            options: {
                plugins,
                scales: {
                    y: {
                        title: { display: true, text: 'LCP (ms)', color: theme.textColor },
                        grid: { color: theme.gridColor },
                        border: { display: false },
                        ticks: { color: theme.textColor, font: { size: 12 } }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: theme.textColor, font: { size: 12 } }
                    }
                }
            }
        };
        await renderChart(browser, 'lcp-boxplot.png', chartConfig, [boxplotPluginPath]);
    }
};
