import path from 'node:path';
import { VARIANTS } from '../types';
import { getRawMetricValues, getSampleSizeByVariant } from '../data';
import { fileExists, formatSampleSizeSubtitle } from '../utils';
const METRICS = [
    { key: 'ttfb', label: 'TTFB', unit: 'ms' },
    { key: 'fcp', label: 'FCP', unit: 'ms' },
    { key: 'lcp', label: 'LCP', unit: 'ms' },
    { key: 'tti', label: 'TTI', unit: 'ms' }
];
export const coreWebVitalsBoxplotsSpec = {
    fileName: 'core-web-vitals-boxplots.png',
    async render({ browser, ctx, theme, renderChart }) {
        const boxplotPluginPath = path.resolve('node_modules/@sgratzl/chartjs-chart-boxplot/build/index.umd.min.js');
        if (!(await fileExists(boxplotPluginPath))) {
            console.warn('Skipping Core Web Vitals boxplots: missing box plot plugin.');
            return;
        }
        const sampleSizes = getSampleSizeByVariant(ctx.rawResults, ctx.primaryNetwork);
        const sampleSubtitle = `${formatSampleSizeSubtitle(sampleSizes, [...VARIANTS])} | network=${ctx.primaryNetwork}`;
        const plugins = {
            legend: { position: 'top' },
            title: { display: true, text: 'Core Web Vitals Distributions', color: theme.textColor },
            subtitle: {
                display: true,
                text: sampleSubtitle,
                font: { size: 12, style: 'italic', family: theme.fontFamily },
                color: theme.subtitleColor,
                padding: { bottom: 8 }
            }
        };
        const chartConfig = {
            type: 'boxplot',
            data: {
                labels: METRICS.map(metric => metric.label),
                datasets: VARIANTS.map(variant => ({
                    label: variant.toUpperCase(),
                    data: METRICS.map(metric => getRawMetricValues(ctx.rawResults, variant, metric.key, ctx.primaryNetwork)),
                    backgroundColor: theme.colors[variant],
                    borderColor: theme.colors[variant]
                }))
            },
            options: {
                plugins,
                scales: {
                    y: {
                        title: { display: true, text: 'ms', color: theme.textColor },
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
        await renderChart(browser, 'core-web-vitals-boxplots.png', chartConfig, [boxplotPluginPath]);
    }
};
