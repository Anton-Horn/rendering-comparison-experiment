import { calculatePower } from '../../lighthouse/statistical-tests';
export const powerCurveSpec = {
    fileName: 'power-curve.png',
    async render({ browser, ctx, theme, renderChart }) {
        const powerSamples = Array.from({ length: 46 }, (_, i) => i + 5);
        const powerValues = powerSamples.map(n => calculatePower(0.5, n));
        const points = powerSamples.map((n, index) => ({ x: n, y: powerValues[index] }));
        const markerPower = calculatePower(0.5, ctx.runs);
        const plugins = {
            legend: { position: 'top' },
            title: { display: true, text: 'Power Analysis Curve', color: theme.textColor },
            subtitle: {
                display: true,
                text: `Analytical curve (d=0.5) | marker at n=${ctx.runs} (power≈${markerPower.toFixed(2)})`,
                font: { size: 12, style: 'italic', family: theme.fontFamily },
                color: theme.subtitleColor,
                padding: { bottom: 8 }
            },
            thresholdLines: {
                lines: [
                    { axis: 'y', value: 0.8, label: 'Power = 0.80', color: '#7f8c8d', dash: [6, 6] },
                    { axis: 'x', value: ctx.runs, label: `n = ${ctx.runs}`, color: '#7f8c8d', dash: [6, 6] }
                ]
            }
        };
        const chartConfig = {
            type: 'line',
            data: {
                datasets: [
                    {
                        label: 'Power (d=0.5)',
                        data: points,
                        borderColor: '#1abc9c',
                        backgroundColor: 'rgba(26, 188, 156, 0.2)',
                        fill: true,
                        tension: 0.3,
                        pointRadius: 0
                    },
                    {
                        label: `n=${ctx.runs}`,
                        data: [{ x: ctx.runs, y: markerPower }],
                        borderColor: '#2c3e50',
                        backgroundColor: '#2c3e50',
                        pointRadius: 5,
                        pointHoverRadius: 6,
                        showLine: false
                    }
                ]
            },
            options: {
                plugins,
                scales: {
                    x: {
                        type: 'linear',
                        title: { display: true, text: 'Sample Size (per group)', color: theme.textColor },
                        min: 5,
                        max: 50,
                        grid: { display: false },
                        ticks: { color: theme.textColor, font: { size: 12 } }
                    },
                    y: {
                        title: { display: true, text: 'Power', color: theme.textColor },
                        min: 0,
                        max: 1,
                        grid: { color: theme.gridColor },
                        border: { display: false },
                        ticks: { color: theme.textColor, font: { size: 12 } }
                    }
                }
            }
        };
        await renderChart(browser, 'power-curve.png', chartConfig);
    }
};
