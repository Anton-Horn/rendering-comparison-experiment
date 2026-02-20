import { VARIANTS } from '../types';
import { withAlpha, formatSampleSizeSubtitle } from '../utils';
import { getSampleSizeByVariant } from '../data';
export const ttiVsFcpSpec = {
    fileName: 'tti-vs-fcp.png',
    async render({ browser, ctx, theme, renderChart }) {
        const sampleSizes = getSampleSizeByVariant(ctx.rawResults, ctx.primaryNetwork);
        const sampleSubtitle = `${formatSampleSizeSubtitle(sampleSizes, [...VARIANTS])} | network=${ctx.primaryNetwork}`;
        const plugins = {
            legend: { position: 'top' },
            title: { display: true, text: 'TTI vs FCP', color: theme.textColor },
            subtitle: {
                display: true,
                text: sampleSubtitle,
                font: { size: 12, style: 'italic', family: theme.fontFamily },
                color: theme.subtitleColor,
                padding: { bottom: 8 }
            },
            diagonalLine: {
                enabled: true,
                color: '#7f8c8d',
                dash: [6, 6],
                label: 'TTI = FCP'
            }
        };
        const chartConfig = {
            type: 'scatter',
            data: {
                datasets: VARIANTS.map(variant => ({
                    label: variant.toUpperCase(),
                    data: ctx.rawResults
                        .filter(result => result.variant === variant && result.networkProfile === ctx.primaryNetwork)
                        .map(result => ({ x: result.metrics.fcp, y: result.metrics.tti }))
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
                        title: { display: true, text: 'FCP (ms)', color: theme.textColor },
                        grid: { display: false },
                        ticks: { color: theme.textColor, font: { size: 12 } }
                    },
                    y: {
                        title: { display: true, text: 'TTI (ms)', color: theme.textColor },
                        grid: { color: theme.gridColor },
                        border: { display: false },
                        ticks: { color: theme.textColor, font: { size: 12 } }
                    }
                }
            }
        };
        await renderChart(browser, 'tti-vs-fcp.png', chartConfig);
    }
};
