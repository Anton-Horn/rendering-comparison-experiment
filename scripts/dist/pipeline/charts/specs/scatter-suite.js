import { VARIANTS } from '../types';
import { withAlpha, formatSampleSizeSubtitle } from '../utils';
import { getSampleSizeByVariant } from '../data';
const SCATTERS = [
    {
        fileName: 'lcp-vs-fcp.png',
        title: 'LCP vs FCP',
        xKey: 'fcp',
        yKey: 'lcp',
        xLabel: 'FCP (ms)',
        yLabel: 'LCP (ms)',
        diagonal: { enabled: true, label: 'LCP = FCP', alignAxes: true }
    },
    {
        fileName: 'ttfb-vs-lcp.png',
        title: 'TTFB vs LCP',
        xKey: 'ttfb',
        yKey: 'lcp',
        xLabel: 'TTFB (ms)',
        yLabel: 'LCP (ms)'
    }
];
export const scatterSuiteSpec = {
    fileName: 'scatter-suite',
    async render({ browser, ctx, theme, renderChart }) {
        const sampleSizes = getSampleSizeByVariant(ctx.rawResults, ctx.primaryNetwork);
        const sampleSubtitle = `${formatSampleSizeSubtitle(sampleSizes, [...VARIANTS])} | network=${ctx.primaryNetwork}`;
        for (const scatter of SCATTERS) {
            const plugins = {
                legend: { position: 'top' },
                title: { display: true, text: scatter.title, color: theme.textColor },
                subtitle: {
                    display: true,
                    text: sampleSubtitle,
                    font: { size: 12, style: 'italic', family: theme.fontFamily },
                    color: theme.subtitleColor,
                    padding: { bottom: 8 }
                }
            };
            if (scatter.diagonal?.enabled) {
                plugins.diagonalLine = {
                    enabled: true,
                    color: '#7f8c8d',
                    dash: [6, 6],
                    label: scatter.diagonal.label
                };
            }
            const chartConfig = {
                type: 'scatter',
                data: {
                    datasets: VARIANTS.map(variant => ({
                        label: variant.toUpperCase(),
                        data: ctx.rawResults
                            .filter(result => result.variant === variant && result.networkProfile === ctx.primaryNetwork)
                            .map(result => ({
                            x: result.metrics[scatter.xKey],
                            y: result.metrics[scatter.yKey]
                        }))
                            .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y)),
                        backgroundColor: withAlpha(theme.colors[variant], 0.4),
                        borderColor: theme.colors[variant],
                        pointRadius: 4,
                        pointHoverRadius: 6
                    }))
                },
                options: {
                    plugins,
                    scales: {
                        x: {
                            title: { display: true, text: scatter.xLabel, color: theme.textColor },
                            grid: { display: false },
                            ticks: { color: theme.textColor, font: { size: 12 } }
                        },
                        y: {
                            title: { display: true, text: scatter.yLabel, color: theme.textColor },
                            grid: { color: theme.gridColor },
                            border: { display: false },
                            ticks: { color: theme.textColor, font: { size: 12 } }
                        }
                    }
                }
            };
            await renderChart(browser, scatter.fileName, chartConfig);
        }
    }
};
