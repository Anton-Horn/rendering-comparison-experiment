import { VARIANTS } from '../types';
import { getMean, getStats, getSampleSizeByVariant } from '../data';
import { formatSampleSizeSubtitle } from '../utils';
export const seoComparisonSpec = {
    fileName: 'seo-comparison.png',
    async render({ browser, ctx, theme, renderChart }) {
        const sampleSizes = getSampleSizeByVariant(ctx.rawResults, ctx.primaryNetwork);
        const sampleSubtitle = `${formatSampleSizeSubtitle(sampleSizes, [...VARIANTS])} | network=${ctx.primaryNetwork}`;
        const errorBars = [
            VARIANTS.map(variant => {
                const stats = getStats(ctx.aggregated, variant, 'seoScore', ctx.primaryNetwork);
                return stats ? { min: stats.confidenceInterval[0], max: stats.confidenceInterval[1] } : null;
            })
        ];
        const plugins = {
            legend: { position: 'top' },
            title: { display: true, text: 'SEO Score Comparison', color: theme.textColor },
            subtitle: {
                display: true,
                text: sampleSubtitle,
                font: { size: 12, style: 'italic', family: theme.fontFamily },
                color: theme.subtitleColor,
                padding: { bottom: 8 }
            },
            errorBars: { values: errorBars, capWidth: 8 },
            dataLabels: { enabled: true, decimals: 0, fontSize: 11 },
            winnerMarkers: {
                enabled: true,
                direction: 'max',
                label: 'WINNER'
            }
        };
        const chartConfig = {
            type: 'bar',
            data: {
                labels: VARIANTS.map(variant => variant.toUpperCase()),
                datasets: [
                    {
                        label: 'SEO Score (0-100)',
                        data: VARIANTS.map(variant => getMean(ctx.aggregated, variant, 'seoScore', ctx.primaryNetwork)),
                        backgroundColor: VARIANTS.map(variant => theme.colors[variant]),
                        borderColor: VARIANTS.map(variant => theme.colors[variant]),
                        borderWidth: 1
                    }
                ]
            },
            options: {
                plugins,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        title: { display: true, text: 'SEO Score', color: theme.textColor },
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
        await renderChart(browser, 'seo-comparison.png', chartConfig);
    }
};
