import { VARIANTS } from '../types';
import { getMean, getSampleSizeByVariant } from '../data';
import { formatSampleSizeSubtitle } from '../utils';
export const coreWebVitalsSpec = {
    fileName: 'core-web-vitals.png',
    async render({ browser, ctx, theme, renderChart }) {
        const metrics = ['ttfb', 'fcp', 'lcp', 'tti'];
        const sampleSizes = getSampleSizeByVariant(ctx.rawResults, ctx.primaryNetwork);
        const sampleSubtitle = `${formatSampleSizeSubtitle(sampleSizes, [...VARIANTS])} | network=${ctx.primaryNetwork}`;
        const plugins = {
            legend: { position: 'top' },
            title: { display: true, text: 'Core Web Vitals', color: theme.textColor },
            subtitle: {
                display: true,
                text: sampleSubtitle,
                font: { size: 12, style: 'italic', family: theme.fontFamily },
                color: theme.subtitleColor,
                padding: { bottom: 8 }
            },
            dataLabels: { enabled: true, decimals: 0, fontSize: 11 },
            thresholdLines: {
                lines: [
                    { axis: 'y', value: 800, label: 'TTFB good (0.8s)', color: '#7f8c8d' },
                    { axis: 'y', value: 1800, label: 'FCP good (1.8s)', color: '#7f8c8d' },
                    { axis: 'y', value: 2500, label: 'LCP good (2.5s)', color: '#7f8c8d' },
                    { axis: 'y', value: 3800, label: 'TTI good (3.8s)', color: '#7f8c8d' }
                ]
            }
        };
        const chartConfig = {
            type: 'bar',
            data: {
                labels: ['TTFB', 'FCP', 'LCP', 'TTI'],
                datasets: VARIANTS.map(variant => ({
                    label: variant.toUpperCase(),
                    data: metrics.map(metric => getMean(ctx.aggregated, variant, metric, ctx.primaryNetwork)),
                    backgroundColor: theme.colors[variant]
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
        await renderChart(browser, 'core-web-vitals.png', chartConfig);
    }
};
