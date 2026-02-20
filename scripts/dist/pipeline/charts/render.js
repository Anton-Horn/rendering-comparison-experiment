import path from 'node:path';
import puppeteer from 'puppeteer';
import { fileExists } from './utils';
import { ensureDir, getChromeExecutablePath } from '../utils';
function buildHtml(theme) {
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; padding: 0; background: #ffffff; }
      #chart { width: ${theme.width}px; height: ${theme.height}px; }
    </style>
  </head>
  <body>
    <canvas id="chart" width="${theme.width}" height="${theme.height}"></canvas>
  </body>
</html>`;
}
export async function launchBrowser() {
    const executablePath = await getChromeExecutablePath();
    console.log(`Using Chrome at: ${executablePath}`);
    return puppeteer.launch({
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-crash-reporter',
            '--disable-breakpad',
            '--disable-dev-shm-usage'
        ],
        executablePath
    });
}
export async function renderChart(browser, theme, outputDir, name, configChart, extraScripts = []) {
    const page = await browser.newPage();
    await page.setViewport({ width: theme.width, height: theme.height, deviceScaleFactor: theme.deviceScaleFactor });
    await page.setContent(buildHtml(theme));
    const chartJsPath = path.resolve('node_modules/chart.js/dist/chart.umd.js');
    await page.addScriptTag({ path: chartJsPath });
    for (const scriptPath of extraScripts) {
        if (await fileExists(scriptPath)) {
            await page.addScriptTag({ path: scriptPath });
        }
        else {
            console.warn(`Chart plugin missing at ${scriptPath}. Skipping.`);
        }
    }
    await page.evaluate((chartConfig, fontFamily) => {
        const canvas = document.getElementById('chart');
        if (!canvas) {
            throw new Error('Chart canvas not found.');
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Chart canvas context not available.');
        }
        chartConfig.options = chartConfig.options || {};
        chartConfig.options.animation = false;
        chartConfig.options.responsive = false;
        chartConfig.options.font = chartConfig.options.font || { family: fontFamily };
        chartConfig.options.plugins = chartConfig.options.plugins || {};
        const plugins = chartConfig.options.plugins || {};
        const significance = plugins.significance;
        if (significance?.comparisons) {
            chartConfig.plugins = chartConfig.plugins || [];
            chartConfig.plugins.push({
                id: 'significance-brackets',
                afterDatasetsDraw(chart) {
                    const comparisons = significance.comparisons;
                    if (!comparisons?.length) {
                        return;
                    }
                    const xScale = chart.scales.x;
                    const yScale = chart.scales.y;
                    const labels = chart.data.labels || [];
                    const winnerLabel = significance.winner?.toUpperCase?.() ?? significance.winner;
                    const winnerIndex = labels.indexOf(winnerLabel);
                    if (winnerIndex === -1) {
                        return;
                    }
                    const baseY = yScale.top + 12;
                    const ctx = chart.ctx;
                    ctx.save();
                    ctx.strokeStyle = '#2c3e50';
                    ctx.fillStyle = '#2c3e50';
                    ctx.lineWidth = 1;
                    comparisons.forEach((comparison, index) => {
                        if (comparison.variant === comparison.winner) {
                            return;
                        }
                        const variantLabel = comparison.variant.toUpperCase();
                        const variantIndex = labels.indexOf(variantLabel);
                        if (variantIndex === -1) {
                            return;
                        }
                        const x1 = xScale.getPixelForValue(winnerIndex);
                        const x2 = xScale.getPixelForValue(variantIndex);
                        const y = baseY + index * 12;
                        const text = comparison.pValueAdjusted !== undefined
                            ? `p=${comparison.pValueAdjusted.toFixed(3)}`
                            : 'p=n/a';
                        ctx.beginPath();
                        ctx.moveTo(x1, y);
                        ctx.lineTo(x2, y);
                        ctx.lineTo(x2, y + 4);
                        ctx.moveTo(x1, y);
                        ctx.lineTo(x1, y + 4);
                        ctx.stroke();
                        ctx.fillText(text, Math.min(x1, x2) + 4, y - 2);
                    });
                    ctx.restore();
                }
            });
        }
        const errorBars = plugins.errorBars;
        if (errorBars?.values) {
            chartConfig.plugins = chartConfig.plugins || [];
            chartConfig.plugins.push({
                id: 'error-bars',
                afterDatasetsDraw(chart) {
                    const yScale = chart.scales.y;
                    if (!yScale) {
                        return;
                    }
                    const ctx = chart.ctx;
                    const capWidth = Number.isFinite(errorBars.capWidth) ? errorBars.capWidth : 8;
                    chart.data.datasets.forEach((dataset, datasetIndex) => {
                        const meta = chart.getDatasetMeta(datasetIndex);
                        meta.data.forEach((element, index) => {
                            const entry = errorBars.values?.[datasetIndex]?.[index];
                            if (!entry || !Number.isFinite(entry.min) || !Number.isFinite(entry.max)) {
                                return;
                            }
                            const x = element.x;
                            const yTop = yScale.getPixelForValue(entry.max);
                            const yBottom = yScale.getPixelForValue(entry.min);
                            ctx.save();
                            ctx.strokeStyle = dataset.borderColor || dataset.backgroundColor || '#2c3e50';
                            ctx.lineWidth = 1.2;
                            ctx.beginPath();
                            ctx.moveTo(x, yTop);
                            ctx.lineTo(x, yBottom);
                            ctx.stroke();
                            ctx.beginPath();
                            ctx.moveTo(x - capWidth / 2, yTop);
                            ctx.lineTo(x + capWidth / 2, yTop);
                            ctx.moveTo(x - capWidth / 2, yBottom);
                            ctx.lineTo(x + capWidth / 2, yBottom);
                            ctx.stroke();
                            ctx.restore();
                        });
                    });
                }
            });
        }
        const thresholdLines = plugins.thresholdLines;
        if (thresholdLines?.lines?.length) {
            chartConfig.plugins = chartConfig.plugins || [];
            chartConfig.plugins.push({
                id: 'threshold-lines',
                afterDraw(chart) {
                    const ctx = chart.ctx;
                    const area = chart.chartArea;
                    ctx.save();
                    thresholdLines.lines.forEach((line) => {
                        if (!Number.isFinite(line.value)) {
                            return;
                        }
                        const axis = line.axis === 'x' ? 'x' : 'y';
                        const scale = axis === 'x' ? chart.scales.x : chart.scales.y;
                        if (!scale) {
                            return;
                        }
                        ctx.strokeStyle = line.color || '#7f8c8d';
                        ctx.lineWidth = 1.2;
                        ctx.setLineDash(line.dash || [6, 6]);
                        ctx.beginPath();
                        if (axis === 'y') {
                            const y = scale.getPixelForValue(line.value);
                            ctx.moveTo(area.left, y);
                            ctx.lineTo(area.right, y);
                            ctx.stroke();
                            ctx.setLineDash([]);
                            if (line.label) {
                                ctx.fillStyle = line.color || '#7f8c8d';
                                ctx.font = `12px ${fontFamily}`;
                                ctx.textAlign = 'right';
                                ctx.textBaseline = 'alphabetic';
                                ctx.fillText(line.label, area.right - 4, y - 4);
                            }
                            return;
                        }
                        const x = scale.getPixelForValue(line.value);
                        ctx.moveTo(x, area.top);
                        ctx.lineTo(x, area.bottom);
                        ctx.stroke();
                        ctx.setLineDash([]);
                        if (line.label) {
                            ctx.fillStyle = line.color || '#7f8c8d';
                            ctx.font = `12px ${fontFamily}`;
                            ctx.textAlign = 'left';
                            ctx.textBaseline = 'top';
                            ctx.fillText(line.label, x + 4, area.top + 4);
                        }
                    });
                    ctx.restore();
                }
            });
        }
        const diagonalLine = plugins.diagonalLine;
        if (diagonalLine?.enabled) {
            chartConfig.plugins = chartConfig.plugins || [];
            chartConfig.plugins.push({
                id: 'diagonal-line',
                afterDraw(chart) {
                    const xScale = chart.scales.x;
                    const yScale = chart.scales.y;
                    if (!xScale || !yScale) {
                        return;
                    }
                    const xMin = xScale.min;
                    const xMax = xScale.max;
                    const yMin = yScale.min;
                    const yMax = yScale.max;
                    if (![xMin, xMax, yMin, yMax].every((value) => Number.isFinite(value))) {
                        return;
                    }
                    const start = Math.max(xMin, yMin);
                    const end = Math.min(xMax, yMax);
                    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
                        return;
                    }
                    const ctx = chart.ctx;
                    ctx.save();
                    ctx.strokeStyle = diagonalLine.color || '#7f8c8d';
                    ctx.lineWidth = 1.2;
                    ctx.setLineDash(diagonalLine.dash || [6, 6]);
                    ctx.beginPath();
                    ctx.moveTo(xScale.getPixelForValue(start), yScale.getPixelForValue(start));
                    ctx.lineTo(xScale.getPixelForValue(end), yScale.getPixelForValue(end));
                    ctx.stroke();
                    ctx.setLineDash([]);
                    if (diagonalLine.label) {
                        ctx.fillStyle = diagonalLine.color || '#7f8c8d';
                        ctx.font = `12px ${fontFamily}`;
                        ctx.textAlign = 'right';
                        ctx.textBaseline = 'bottom';
                        ctx.fillText(diagonalLine.label, xScale.getPixelForValue(end) - 6, yScale.getPixelForValue(end) - 6);
                    }
                    ctx.restore();
                }
            });
        }
        const dataLabels = plugins.dataLabels;
        if (dataLabels?.enabled) {
            chartConfig.plugins = chartConfig.plugins || [];
            chartConfig.plugins.push({
                id: 'data-labels',
                afterDatasetsDraw(chart) {
                    if (chart.config.type !== 'bar') {
                        return;
                    }
                    const ctx = chart.ctx;
                    ctx.save();
                    ctx.fillStyle = dataLabels.color || '#2c3e50';
                    const fontSize = Number.isFinite(dataLabels.fontSize) ? dataLabels.fontSize : 12;
                    ctx.font = `${fontSize}px ${fontFamily}`;
                    ctx.textAlign = 'center';
                    chart.data.datasets.forEach((dataset, datasetIndex) => {
                        const meta = chart.getDatasetMeta(datasetIndex);
                        meta.data.forEach((bar, index) => {
                            const rawValue = dataset.data[index];
                            if (!Number.isFinite(rawValue)) {
                                return;
                            }
                            const decimals = Number.isFinite(dataLabels.decimals) ? dataLabels.decimals : 0;
                            ctx.fillText(rawValue.toFixed(decimals), bar.x, bar.y - 6);
                        });
                    });
                    ctx.restore();
                }
            });
        }
        const winnerMarkers = plugins.winnerMarkers;
        if (winnerMarkers?.enabled) {
            chartConfig.plugins = chartConfig.plugins || [];
            chartConfig.plugins.push({
                id: 'winner-markers',
                afterDatasetsDraw(chart) {
                    if (chart.config.type !== 'bar') {
                        return;
                    }
                    const ctx = chart.ctx;
                    const datasets = chart.data.datasets || [];
                    const sampleDataset = datasets[0];
                    const pointCount = Array.isArray(sampleDataset?.data) ? sampleDataset.data.length : 0;
                    if (!pointCount || datasets.length < 2) {
                        return;
                    }
                    for (let index = 0; index < pointCount; index += 1) {
                        let bestDatasetIndex = -1;
                        let bestValue = winnerMarkers.direction === 'max' ? -Infinity : Infinity;
                        datasets.forEach((dataset, datasetIndex) => {
                            const value = dataset.data?.[index];
                            if (!Number.isFinite(value)) {
                                return;
                            }
                            if (winnerMarkers.direction === 'max') {
                                if (value > bestValue) {
                                    bestValue = value;
                                    bestDatasetIndex = datasetIndex;
                                }
                                return;
                            }
                            if (value < bestValue) {
                                bestValue = value;
                                bestDatasetIndex = datasetIndex;
                            }
                        });
                        if (bestDatasetIndex === -1) {
                            continue;
                        }
                        const meta = chart.getDatasetMeta(bestDatasetIndex);
                        const element = meta.data?.[index];
                        if (!element) {
                            continue;
                        }
                        const radius = 10;
                        ctx.save();
                        ctx.strokeStyle = '#2c3e50';
                        ctx.lineWidth = 1.4;
                        ctx.beginPath();
                        ctx.arc(element.x, element.y, radius, 0, Math.PI * 2);
                        ctx.stroke();
                        if (winnerMarkers.label) {
                            ctx.fillStyle = '#2c3e50';
                            ctx.font = `11px ${fontFamily}`;
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'bottom';
                            ctx.fillText(winnerMarkers.label, element.x, element.y - radius - 2);
                        }
                        ctx.restore();
                    }
                }
            });
        }
        const matrixLabels = plugins.matrixLabels;
        if (Array.isArray(matrixLabels?.texts) && matrixLabels.texts.length) {
            chartConfig.plugins = chartConfig.plugins || [];
            chartConfig.plugins.push({
                id: 'matrix-labels',
                afterDatasetsDraw(chart) {
                    const datasetIndex = 0;
                    const meta = chart.getDatasetMeta(datasetIndex);
                    const ctx = chart.ctx;
                    const fontSize = Number.isFinite(matrixLabels.fontSize) ? matrixLabels.fontSize : 11;
                    ctx.save();
                    ctx.fillStyle = matrixLabels.color || '#1f2d3d';
                    ctx.font = `${fontSize}px ${fontFamily}`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    meta.data.forEach((el, idx) => {
                        const text = matrixLabels.texts[idx];
                        if (!text) {
                            return;
                        }
                        ctx.fillText(text, el.x, el.y);
                    });
                    ctx.restore();
                }
            });
        }
        const chart = new window.Chart(ctx, chartConfig);
        chart.update();
    }, configChart, theme.fontFamily);
    const canvasHandle = await page.$('#chart');
    if (!canvasHandle) {
        throw new Error('Chart canvas handle missing.');
    }
    await ensureDir(outputDir);
    await canvasHandle.screenshot({ path: path.join(outputDir, name) });
    await page.close();
}
export async function renderCustomCanvas(browser, theme, outputDir, name, drawScript) {
    const page = await browser.newPage();
    await page.setViewport({ width: theme.width, height: theme.height, deviceScaleFactor: theme.deviceScaleFactor });
    await page.setContent(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; padding: 0; background: #ffffff; }
      #chart { width: ${theme.width}px; height: ${theme.height}px; }
    </style>
  </head>
  <body>
    <canvas id="chart" width="${theme.width}" height="${theme.height}"></canvas>
    <script>
      ${drawScript}
    </script>
  </body>
</html>`);
    const canvasHandle = await page.$('#chart');
    if (!canvasHandle) {
        throw new Error('Custom chart canvas handle missing.');
    }
    await ensureDir(outputDir);
    await canvasHandle.screenshot({ path: path.join(outputDir, name) });
    await page.close();
}
