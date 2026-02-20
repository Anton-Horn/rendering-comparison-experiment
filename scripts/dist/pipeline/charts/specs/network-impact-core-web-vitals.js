import { VARIANTS } from '../types';
import { getMean } from '../data';
const NETWORKS = ['desktop', 'mobile-4g', 'mobile-3g'];
const METRICS = [
    { key: 'ttfb', label: 'TTFB', unit: 'ms' },
    { key: 'fcp', label: 'FCP', unit: 'ms' },
    { key: 'lcp', label: 'LCP', unit: 'ms' },
    { key: 'tti', label: 'TTI', unit: 'ms' }
];
export const networkImpactCoreWebVitalsSpec = {
    fileName: 'network-impact-ttfb.png',
    async render({ browser, ctx, theme, renderChart }) {
        const availableNetworks = NETWORKS.filter(network => ctx.aggregated.some(item => item.networkProfile === network));
        if (!availableNetworks.length) {
            return;
        }
        for (const metric of METRICS) {
            const plugins = {
                legend: { position: 'top' },
                title: { display: true, text: `Network Impact on ${metric.label}`, color: theme.textColor },
                subtitle: {
                    display: true,
                    text: `${metric.label} mean per variant, per network`,
                    font: { size: 12, style: 'italic', family: theme.fontFamily },
                    color: theme.subtitleColor,
                    padding: { bottom: 8 }
                },
                dataLabels: { enabled: true, decimals: 0, fontSize: 10 }
            };
            const chartConfig = {
                type: 'bar',
                data: {
                    labels: availableNetworks.map(network => network.toUpperCase()),
                    datasets: VARIANTS.map(variant => ({
                        label: variant.toUpperCase(),
                        data: availableNetworks.map(network => getMean(ctx.aggregated, variant, metric.key, network)),
                        backgroundColor: theme.colors[variant]
                    }))
                },
                options: {
                    plugins,
                    scales: {
                        y: {
                            title: { display: true, text: metric.unit, color: theme.textColor },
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
            await renderChart(browser, `network-impact-${metric.key}.png`, chartConfig);
        }
    }
};
