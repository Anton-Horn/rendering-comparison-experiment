import { access, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { config } from './config';
import { ensureDir, getChromeExecutablePath } from './utils';
import { calculateCohenD, calculatePower } from './statistical-tests';
const width = 1200;
const height = 700;
const deviceScaleFactor = 2;
const fontFamily = '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif';
const textColor = '#2c3e50';
const subtitleColor = '#6c7a89';
const gridColor = '#ecf0f1';
const colors = {
    rsc: '#0072B2',
    ssr: '#009E73',
    isr: '#D55E00',
    csr: '#CC79A7'
};
const variants = ['rsc', 'ssr', 'isr', 'csr'];
async function fileExists(filePath) {
    try {
        await access(filePath);
        return true;
    }
    catch {
        return false;
    }
}
async function loadRawResults() {
    const files = await readdir(config.paths.raw);
    const results = [];
    for (const file of files) {
        if (!file.endsWith('.json')) {
            continue;
        }
        const content = await readFile(path.join(config.paths.raw, file), 'utf8');
        results.push(JSON.parse(content));
    }
    return results;
}
function getRawMetricValues(rawResults, variant, metric, networkProfile) {
    return rawResults
        .filter(result => result.variant === variant && result.networkProfile === networkProfile)
        .map(result => result.metrics[metric]);
}
function getMean(aggregated, variant, metric, networkProfile) {
    const item = aggregated.find(entry => entry.variant === variant && entry.metric === metric && entry.networkProfile === networkProfile);
    return item ? item.stats.mean : 0;
}
function getStats(aggregated, variant, metric, networkProfile) {
    return aggregated.find(entry => entry.variant === variant && entry.metric === metric && entry.networkProfile === networkProfile)?.stats ?? null;
}
function getSampleSize(rawResults, variant, networkProfile) {
    return rawResults.filter(result => result.variant === variant && result.networkProfile === networkProfile).length;
}
function getSampleSizeByVariant(rawResults, networkProfile) {
    return variants.reduce((acc, variant) => {
        acc[variant] = getSampleSize(rawResults, variant, networkProfile);
        return acc;
    }, {});
}
function formatSampleSizeSubtitle(counts) {
    const values = Object.values(counts).filter(value => value > 0);
    const uniqueValues = new Set(values);
    if (uniqueValues.size === 1) {
        const value = values[0] ?? 0;
        return `n=${value} per variant`;
    }
    return `n per variant: ${variants.map(variant => `${variant.toUpperCase()}=${counts[variant]}`).join(', ')}`;
}
function withAlpha(hexColor, alpha) {
    const hex = hexColor.replace('#', '');
    if (hex.length !== 6) {
        return hexColor;
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
function getBundleMetric(bundleData, variant, key) {
    const item = bundleData.find(entry => entry.variant === variant);
    return item ? item[key] : 0;
}
function buildHtml() {
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; padding: 0; background: #ffffff; }
      #chart { width: ${width}px; height: ${height}px; }
    </style>
  </head>
  <body>
    <canvas id="chart" width="${width}" height="${height}"></canvas>
  </body>
</html>`;
}
function buildTreemapHtml(variant, files) {
    const typeColors = {
        js: '#3498db',
        css: '#2ecc71',
        image: '#f39c12',
        other: '#95a5a6'
    };
    const grouped = files.reduce((acc, file) => {
        acc[file.type] = acc[file.type] || [];
        acc[file.type].push(file);
        return acc;
    }, { js: [], css: [], image: [], other: [] });
    Object.values(grouped).forEach(group => group.sort((a, b) => b.size - a.size));
    const treemapData = {
        name: variant.toUpperCase(),
        children: Object.keys(grouped).map(type => ({
            name: type.toUpperCase(),
            type,
            children: grouped[type].map(file => ({
                name: path.basename(file.path),
                path: file.path,
                size: file.size,
                type: file.type
            }))
        }))
    };
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${variant.toUpperCase()} Bundle Treemap</title>
    <style>
      :root {
        color-scheme: light;
        --text: #1f2d3d;
        --muted: #6c7a89;
        --border: #dfe6e9;
        --bg: #f9fbfc;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: "IBM Plex Sans", "Helvetica Neue", Arial, sans-serif;
        color: var(--text);
        background: var(--bg);
      }
      header {
        padding: 20px 28px 12px;
      }
      h1 {
        margin: 0 0 6px;
        font-size: 20px;
        letter-spacing: 0.02em;
      }
      p {
        margin: 0;
        font-size: 13px;
        color: var(--muted);
      }
      #legend {
        display: flex;
        gap: 16px;
        flex-wrap: wrap;
        padding: 0 28px 12px;
      }
      .legend-item {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: var(--muted);
      }
      .swatch {
        width: 12px;
        height: 12px;
        border-radius: 3px;
      }
      #treemap {
        position: relative;
        margin: 0 28px 28px;
        height: 72vh;
        min-height: 420px;
        border: 1px solid var(--border);
        border-radius: 12px;
        background: #ffffff;
        overflow: hidden;
      }
      .cell {
        position: absolute;
        border: 1px solid rgba(255, 255, 255, 0.6);
        overflow: hidden;
        display: flex;
        align-items: flex-end;
        justify-content: flex-start;
        padding: 6px;
        font-size: 11px;
        line-height: 1.1;
        color: rgba(255, 255, 255, 0.9);
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
      }
      .cell span {
        display: block;
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tooltip {
        position: fixed;
        pointer-events: none;
        background: rgba(20, 20, 20, 0.92);
        color: #ffffff;
        padding: 8px 10px;
        border-radius: 6px;
        font-size: 12px;
        line-height: 1.4;
        opacity: 0;
        transform: translate(-50%, -120%);
        transition: opacity 0.12s ease;
        z-index: 10;
        max-width: 320px;
        word-break: break-word;
      }
    </style>
  </head>
  <body>
    <header>
      <h1>${variant.toUpperCase()} Bundle Composition</h1>
      <p>Treemap generated from bundle output sizes.</p>
    </header>
    <section id="legend">
      ${Object.entries(typeColors)
        .map(([type, color]) => `<div class="legend-item"><span class="swatch" style="background:${color}"></span>${type.toUpperCase()}</div>`)
        .join('')}
    </section>
    <div id="treemap"></div>
    <div id="tooltip" class="tooltip"></div>
    <script>
      const data = ${JSON.stringify(treemapData)};
      const typeColors = ${JSON.stringify(typeColors)};
      const tooltip = document.getElementById('tooltip');

      function formatBytes(bytes) {
        if (!bytes) return '0 B';
        const units = ['B', 'KB', 'MB', 'GB'];
        let value = bytes;
        let idx = 0;
        while (value >= 1024 && idx < units.length - 1) {
          value /= 1024;
          idx += 1;
        }
        return value.toFixed(value >= 10 || idx === 0 ? 0 : 1) + ' ' + units[idx];
      }

      function sumSizes(node) {
        if (!node.children || node.children.length === 0) {
          return node.size || 0;
        }
        node.size = node.children.reduce((sum, child) => sum + sumSizes(child), 0);
        return node.size;
      }

      function layout(node, x, y, width, height, vertical, leaves) {
        if (!node.children || node.children.length === 0) {
          leaves.push({ x, y, width, height, node });
          return;
        }
        let offset = 0;
        const total = node.size || 1;
        node.children.forEach(child => {
          const fraction = child.size / total;
          if (vertical) {
            const childWidth = width * fraction;
            layout(child, x + offset, y, childWidth, height, !vertical, leaves);
            offset += childWidth;
          } else {
            const childHeight = height * fraction;
            layout(child, x, y + offset, width, childHeight, !vertical, leaves);
            offset += childHeight;
          }
        });
      }

      function renderTreemap() {
        const container = document.getElementById('treemap');
        container.innerHTML = '';
        const width = container.clientWidth;
        const height = container.clientHeight;

        sumSizes(data);
        const leaves = [];
        layout(data, 0, 0, width, height, true, leaves);

        leaves.forEach(item => {
          const leaf = item.node;
          if (!leaf.size || item.width < 2 || item.height < 2) {
            return;
          }
          const cell = document.createElement('div');
          cell.className = 'cell';
          cell.style.left = (item.x / width * 100) + '%';
          cell.style.top = (item.y / height * 100) + '%';
          cell.style.width = (item.width / width * 100) + '%';
          cell.style.height = (item.height / height * 100) + '%';
          cell.style.background = typeColors[leaf.type] || '#7f8c8d';
          cell.innerHTML = '<span>' + leaf.name + '</span>';
          cell.addEventListener('mousemove', event => {
            tooltip.style.left = event.clientX + 'px';
            tooltip.style.top = event.clientY + 'px';
            tooltip.style.opacity = '1';
            tooltip.textContent = leaf.path + ' • ' + formatBytes(leaf.size);
          });
          cell.addEventListener('mouseleave', () => {
            tooltip.style.opacity = '0';
          });
          container.appendChild(cell);
        });
      }

      window.addEventListener('resize', () => {
        window.requestAnimationFrame(renderTreemap);
      });

      renderTreemap();
    </script>
  </body>
</html>`;
}
async function renderChart(browser, name, configChart, extraScripts = []) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor });
    await page.setContent(buildHtml());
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
    await page.evaluate((chartConfig) => {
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
        chartConfig.options.font = chartConfig.options.font || { family: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif' };
        chartConfig.options.plugins = chartConfig.options.plugins || {};
        const significance = chartConfig.options.plugins?.significance;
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
        const errorBars = chartConfig.options.plugins?.errorBars;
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
        const thresholdLines = chartConfig.options.plugins?.thresholdLines;
        if (thresholdLines?.lines?.length) {
            chartConfig.plugins = chartConfig.plugins || [];
            chartConfig.plugins.push({
                id: 'threshold-lines',
                afterDraw(chart) {
                    const yScale = chart.scales.y;
                    if (!yScale) {
                        return;
                    }
                    const ctx = chart.ctx;
                    const area = chart.chartArea;
                    ctx.save();
                    thresholdLines.lines.forEach((line) => {
                        if (!Number.isFinite(line.value)) {
                            return;
                        }
                        const y = yScale.getPixelForValue(line.value);
                        ctx.strokeStyle = line.color || '#7f8c8d';
                        ctx.lineWidth = 1.2;
                        ctx.setLineDash(line.dash || [6, 6]);
                        ctx.beginPath();
                        ctx.moveTo(area.left, y);
                        ctx.lineTo(area.right, y);
                        ctx.stroke();
                        ctx.setLineDash([]);
                        if (line.label) {
                            ctx.fillStyle = line.color || '#7f8c8d';
                            ctx.font = '12px "IBM Plex Sans", "Helvetica Neue", Arial, sans-serif';
                            ctx.textAlign = 'right';
                            ctx.fillText(line.label, area.right - 4, y - 4);
                        }
                    });
                    ctx.restore();
                }
            });
        }
        const dataLabels = chartConfig.options.plugins?.dataLabels;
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
                    ctx.font = `${fontSize}px "IBM Plex Sans", "Helvetica Neue", Arial, sans-serif`;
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
        // @ts-expect-error Chart is injected by chart.js UMD.
        const chart = new window.Chart(ctx, chartConfig);
        chart.update();
    }, configChart);
    const canvasHandle = await page.$('#chart');
    if (!canvasHandle) {
        throw new Error('Chart canvas handle missing.');
    }
    await ensureDir(config.paths.charts);
    await canvasHandle.screenshot({ path: path.join(config.paths.charts, name) });
    await page.close();
}
async function renderCustomCanvas(browser, name, drawScript) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor });
    await page.setContent(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; padding: 0; background: #ffffff; }
      #chart { width: ${width}px; height: ${height}px; }
    </style>
  </head>
  <body>
    <canvas id="chart" width="${width}" height="${height}"></canvas>
    <script>
      ${drawScript}
    </script>
  </body>
</html>`);
    const canvasHandle = await page.$('#chart');
    if (!canvasHandle) {
        throw new Error('Custom chart canvas handle missing.');
    }
    await ensureDir(config.paths.charts);
    await canvasHandle.screenshot({ path: path.join(config.paths.charts, name) });
    await page.close();
}
async function generateBundleCompositionWaterfall(browser, bundleData) {
    const hasCompressionData = bundleData.some(b => b.jsTransferSize !== undefined);
    if (!hasCompressionData) {
        console.warn('Skipping bundle composition waterfall: no compression data available.');
        return;
    }
    // Create datasets for each category
    const categories = ['framework', 'runtime', 'polyfill', 'app', 'page'];
    const categoryLabels = {
        framework: 'Framework',
        runtime: 'Runtime',
        polyfill: 'Polyfills',
        app: 'App Code',
        page: 'Pages'
    };
    const categoryColors = {
        framework: '#3498db',
        runtime: '#9b59b6',
        polyfill: '#e74c3c',
        app: '#2ecc71',
        page: '#f39c12'
    };
    const datasets = [];
    // Add uncompressed datasets (faded)
    for (const category of categories) {
        const key = `${category}Size`;
        datasets.push({
            label: `${categoryLabels[category]} (Uncompressed)`,
            data: variants.map(variant => {
                const stats = bundleData.find(b => b.variant === variant);
                const size = stats?.[key];
                return size ? size / 1024 : 0;
            }),
            backgroundColor: withAlpha(categoryColors[category], 0.3),
            borderColor: categoryColors[category],
            borderWidth: 1,
            stack: 'uncompressed'
        });
    }
    // Add transfer datasets (solid)
    for (const category of categories) {
        const key = `${category}TransferSize`;
        datasets.push({
            label: `${categoryLabels[category]} (Transfer)`,
            data: variants.map(variant => {
                const stats = bundleData.find(b => b.variant === variant);
                const size = stats?.[key];
                return size ? size / 1024 : 0;
            }),
            backgroundColor: withAlpha(categoryColors[category], 0.8),
            borderColor: categoryColors[category],
            borderWidth: 1,
            stack: 'transfer'
        });
    }
    await renderChart(browser, 'bundle-composition-waterfall.png', {
        type: 'bar',
        data: {
            labels: variants.map(v => v.toUpperCase()),
            datasets
        },
        options: {
            indexAxis: 'y',
            plugins: {
                legend: { position: 'right' },
                title: {
                    display: true,
                    text: 'Bundle Composition: Uncompressed vs Transfer Size',
                    color: textColor
                },
                subtitle: {
                    display: true,
                    text: 'Left segments: Uncompressed | Right segments: Gzipped Transfer',
                    font: { size: 12, style: 'italic', family: fontFamily },
                    color: subtitleColor,
                    padding: { bottom: 8 }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    title: { display: true, text: 'Size (KB)', color: textColor },
                    grid: { color: gridColor },
                    border: { display: false },
                    ticks: { color: textColor, font: { size: 12 } }
                },
                y: {
                    stacked: true,
                    grid: { display: false },
                    ticks: { color: textColor, font: { size: 12 } }
                }
            }
        }
    });
}
async function generateBundleCategoryComparison(browser, bundleData) {
    const categories = [
        { key: 'framework', label: 'Framework' },
        { key: 'runtime', label: 'Runtime' },
        { key: 'polyfill', label: 'Polyfills' },
        { key: 'app', label: 'App Code' },
        { key: 'page', label: 'Pages' }
    ];
    const datasets = variants.map(variant => {
        const stats = bundleData.find(b => b.variant === variant);
        return {
            label: variant.toUpperCase(),
            data: categories.map(cat => {
                const sizeKey = `${cat.key}Size`;
                const size = stats?.[sizeKey];
                return size ? size / 1024 : 0;
            }),
            backgroundColor: colors[variant]
        };
    });
    await renderChart(browser, 'bundle-category-comparison.png', {
        type: 'bar',
        data: {
            labels: categories.map(c => c.label),
            datasets
        },
        options: {
            plugins: {
                legend: { position: 'top' },
                title: {
                    display: true,
                    text: 'Bundle Category Breakdown by Variant',
                    color: textColor
                },
                subtitle: {
                    display: true,
                    text: 'Uncompressed sizes per category',
                    font: { size: 12, style: 'italic', family: fontFamily },
                    color: subtitleColor,
                    padding: { bottom: 8 }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: textColor, font: { size: 12 } }
                },
                y: {
                    title: { display: true, text: 'Size (KB)', color: textColor },
                    grid: { color: gridColor },
                    border: { display: false },
                    ticks: { color: textColor, font: { size: 12 } }
                }
            }
        }
    });
}
async function generateCompressionRatiosChart(browser, bundleData) {
    const hasCompressionData = bundleData.some(b => b.jsCompressionRatio !== undefined);
    if (!hasCompressionData) {
        console.warn('Skipping compression ratios chart: no compression data available.');
        return;
    }
    await renderChart(browser, 'compression-ratios.png', {
        type: 'bar',
        data: {
            labels: variants.map(v => v.toUpperCase()),
            datasets: [
                {
                    label: 'JavaScript Compression %',
                    data: variants.map(variant => {
                        const stats = bundleData.find(b => b.variant === variant);
                        return stats?.jsCompressionRatio || 0;
                    }),
                    backgroundColor: 'rgba(52, 152, 219, 0.6)',
                    borderColor: '#3498db',
                    borderWidth: 1
                },
                {
                    label: 'CSS Compression %',
                    data: variants.map(variant => {
                        const stats = bundleData.find(b => b.variant === variant);
                        return stats?.cssCompressionRatio || 0;
                    }),
                    backgroundColor: 'rgba(46, 204, 113, 0.6)',
                    borderColor: '#2ecc71',
                    borderWidth: 1
                }
            ]
        },
        options: {
            plugins: {
                legend: { position: 'top' },
                title: {
                    display: true,
                    text: 'Compression Effectiveness by Variant',
                    color: textColor
                },
                subtitle: {
                    display: true,
                    text: 'Percentage reduction from uncompressed to gzipped',
                    font: { size: 12, style: 'italic', family: fontFamily },
                    color: subtitleColor,
                    padding: { bottom: 8 }
                },
                dataLabels: { enabled: true, decimals: 1, fontSize: 11 }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: textColor, font: { size: 12 } }
                },
                y: {
                    title: { display: true, text: 'Compression Ratio (%)', color: textColor },
                    min: 0,
                    max: 100,
                    grid: { color: gridColor },
                    border: { display: false },
                    ticks: { color: textColor, font: { size: 12 } }
                }
            }
        }
    });
}
async function generateTreemaps(bundleData) {
    await ensureDir(config.paths.charts);
    for (const variant of variants) {
        const bundle = bundleData.find(entry => entry.variant === variant);
        const files = bundle?.breakdown?.files || [];
        if (files.length === 0) {
            console.warn(`Skipping treemap for ${variant}: no bundle breakdown data.`);
            continue;
        }
        const html = buildTreemapHtml(variant, files);
        const outputPath = path.join(config.paths.charts, `treemap-${variant}.html`);
        await writeFile(outputPath, html);
        console.log(`Generated treemap for ${variant} at ${outputPath}`);
    }
}
async function generateSEOChart(browser, aggregated, sampleSubtitle, networkProfile) {
    const seoErrorBars = [
        variants.map(variant => {
            const stats = getStats(aggregated, variant, 'seoScore', networkProfile);
            return stats ? { min: stats.confidenceInterval[0], max: stats.confidenceInterval[1] } : null;
        })
    ];
    const seoPlugins = {
        legend: { position: 'top' },
        title: { display: true, text: 'SEO Score Comparison', color: textColor },
        subtitle: {
            display: true,
            text: sampleSubtitle,
            font: { size: 12, style: 'italic', family: fontFamily },
            color: subtitleColor,
            padding: { bottom: 8 }
        },
        errorBars: { values: seoErrorBars, capWidth: 8 },
        dataLabels: { enabled: true, decimals: 0, fontSize: 11 }
    };
    await renderChart(browser, 'seo-comparison.png', {
        type: 'bar',
        data: {
            labels: variants.map(variant => variant.toUpperCase()),
            datasets: [
                {
                    label: 'SEO Score (0-100)',
                    data: variants.map(variant => getMean(aggregated, variant, 'seoScore', networkProfile)),
                    backgroundColor: variants.map(variant => colors[variant]),
                    borderColor: variants.map(variant => colors[variant]),
                    borderWidth: 1
                }
            ]
        },
        options: {
            plugins: seoPlugins,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    title: { display: true, text: 'SEO Score', color: textColor },
                    grid: { color: gridColor },
                    border: { display: false },
                    ticks: { color: textColor, font: { size: 12 } }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: textColor, font: { size: 12 } }
                }
            }
        }
    });
}
async function main() {
    const aggregatedPath = path.join(config.paths.processed, 'aggregated.json');
    const aggregated = JSON.parse(await readFile(aggregatedPath, 'utf8'));
    const comparisonPath = path.join(config.paths.processed, 'comparison.json');
    const comparisons = JSON.parse(await readFile(comparisonPath, 'utf8'));
    const bundleData = [];
    console.log('Bundle charts are disabled (bundle analysis moved to @next/bundle-analyzer HTML reports).');
    const rawResults = await loadRawResults();
    const primaryNetwork = config.primaryNetwork;
    const sampleSizes = getSampleSizeByVariant(rawResults, primaryNetwork);
    const sampleSubtitle = `${formatSampleSizeSubtitle(sampleSizes)} | network=${primaryNetwork}`;
    const executablePath = await getChromeExecutablePath();
    const boxplotPluginPath = path.resolve('node_modules/@sgratzl/chartjs-chart-boxplot/build/index.umd.min.js');
    console.log(`Using Chrome at: ${executablePath}`);
    const browser = await puppeteer.launch({
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-crash-reporter',
            '--disable-breakpad',
            '--disable-dev-shm-usage'
        ],
        executablePath
    });
    try {
        const coreVitalsMetrics = ['ttfb', 'fcp', 'lcp', 'tti'];
        const coreVitalsErrorBars = variants.map(variant => coreVitalsMetrics.map(metric => {
            const stats = getStats(aggregated, variant, metric, primaryNetwork);
            return stats ? { min: stats.confidenceInterval[0], max: stats.confidenceInterval[1] } : null;
        }));
        const coreVitalsPlugins = {
            legend: { position: 'top' },
            title: { display: true, text: 'Core Web Vitals', color: textColor },
            subtitle: {
                display: true,
                text: sampleSubtitle,
                font: { size: 12, style: 'italic', family: fontFamily },
                color: subtitleColor,
                padding: { bottom: 8 }
            },
            errorBars: { values: coreVitalsErrorBars, capWidth: 8 },
            dataLabels: { enabled: true, decimals: 0, fontSize: 11 },
            thresholdLines: {
                lines: [
                    { value: 800, label: 'TTFB good (0.8s)', color: '#7f8c8d' },
                    { value: 1800, label: 'FCP good (1.8s)', color: '#7f8c8d' },
                    { value: 2500, label: 'LCP good (2.5s)', color: '#7f8c8d' },
                    { value: 3800, label: 'TTI good (3.8s)', color: '#7f8c8d' }
                ]
            }
        };
        await renderChart(browser, 'core-web-vitals.png', {
            type: 'bar',
            data: {
                labels: ['TTFB', 'FCP', 'LCP', 'TTI'],
                datasets: variants.map(variant => ({
                    label: variant.toUpperCase(),
                    data: [
                        getMean(aggregated, variant, 'ttfb', primaryNetwork),
                        getMean(aggregated, variant, 'fcp', primaryNetwork),
                        getMean(aggregated, variant, 'lcp', primaryNetwork),
                        getMean(aggregated, variant, 'tti', primaryNetwork)
                    ],
                    backgroundColor: colors[variant]
                }))
            },
            options: {
                plugins: coreVitalsPlugins,
                scales: {
                    y: {
                        title: { display: true, text: 'ms', color: textColor },
                        grid: { color: gridColor },
                        border: { display: false },
                        ticks: { color: textColor, font: { size: 12 } }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: textColor, font: { size: 12 } }
                    }
                }
            }
        });
        await generateSEOChart(browser, aggregated, sampleSubtitle, primaryNetwork);
        if (bundleData.length > 0) {
            await renderChart(browser, 'bundle-sizes.png', {
                type: 'bar',
                data: {
                    labels: variants.map(variant => variant.toUpperCase()),
                    datasets: [
                        {
                            label: 'HTML',
                            data: variants.map(variant => getBundleMetric(bundleData, variant, 'htmlSize') / 1024),
                            backgroundColor: 'rgba(142, 68, 173, 0.6)'
                        },
                        {
                            label: 'CSS',
                            data: variants.map(variant => getBundleMetric(bundleData, variant, 'cssSize') / 1024),
                            backgroundColor: 'rgba(75, 192, 192, 0.6)'
                        },
                        {
                            label: 'JavaScript',
                            data: variants.map(variant => getBundleMetric(bundleData, variant, 'jsSize') / 1024),
                            backgroundColor: 'rgba(54, 162, 235, 0.6)'
                        },
                        {
                            label: 'Images',
                            data: variants.map(variant => getBundleMetric(bundleData, variant, 'imageSize') / 1024),
                            backgroundColor: 'rgba(255, 159, 64, 0.6)'
                        }
                    ]
                },
                options: {
                    plugins: {
                        legend: { position: 'top' },
                        title: { display: true, text: 'Bundle Size Comparison', color: textColor },
                        subtitle: {
                            display: true,
                            text: 'n=1 build per variant',
                            font: { size: 12, style: 'italic', family: fontFamily },
                            color: subtitleColor,
                            padding: { bottom: 8 }
                        }
                    },
                    scales: {
                        x: {
                            stacked: true,
                            grid: { display: false },
                            ticks: { color: textColor, font: { size: 12 } }
                        },
                        y: {
                            stacked: true,
                            title: { display: true, text: 'Size (KB)', color: textColor },
                            grid: { color: gridColor },
                            border: { display: false },
                            ticks: { color: textColor, font: { size: 12 } }
                        }
                    }
                }
            });
            // Generate enhanced bundle charts
            console.log('Generating bundle composition waterfall...');
            await generateBundleCompositionWaterfall(browser, bundleData);
            console.log('Generating bundle category comparison...');
            await generateBundleCategoryComparison(browser, bundleData);
            console.log('Generating compression ratios chart...');
            await generateCompressionRatiosChart(browser, bundleData);
        }
        else {
            console.warn('Skipping bundle size chart: bundle analysis data missing.');
        }
        await renderChart(browser, 'tti-vs-fcp.png', {
            type: 'scatter',
            data: {
                datasets: variants.map(variant => ({
                    label: variant.toUpperCase(),
                    data: rawResults
                        .filter(result => result.variant === variant)
                        .map(result => ({ x: result.metrics.fcp, y: result.metrics.tti }))
                        .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y)),
                    backgroundColor: withAlpha(colors[variant], 0.4),
                    borderColor: colors[variant],
                    pointRadius: 4,
                    pointHoverRadius: 6
                }))
            },
            options: {
                plugins: {
                    legend: { position: 'top' },
                    title: { display: true, text: 'TTI vs FCP', color: textColor },
                    subtitle: {
                        display: true,
                        text: sampleSubtitle,
                        font: { size: 12, style: 'italic', family: fontFamily },
                        color: subtitleColor,
                        padding: { bottom: 8 }
                    }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'FCP (ms)', color: textColor },
                        grid: { display: false },
                        ticks: { color: textColor, font: { size: 12 } }
                    },
                    y: {
                        title: { display: true, text: 'TTI (ms)', color: textColor },
                        grid: { color: gridColor },
                        border: { display: false },
                        ticks: { color: textColor, font: { size: 12 } }
                    }
                }
            }
        });
        const lcpComparison = comparisons.find(entry => entry.metric === 'lcp' && entry.networkProfile === primaryNetwork);
        if (lcpComparison && await fileExists(boxplotPluginPath)) {
            const significanceComparisons = lcpComparison.comparisons.map(item => ({
                winner: lcpComparison.winner,
                variant: item.variant,
                pValueAdjusted: item.pValueAdjusted
            }));
            const boxplotPlugins = {
                legend: { position: 'top' },
                title: { display: true, text: 'LCP Box Plot', color: textColor },
                subtitle: {
                    display: true,
                    text: sampleSubtitle,
                    font: { size: 12, style: 'italic', family: fontFamily },
                    color: subtitleColor,
                    padding: { bottom: 8 }
                },
                significance: {
                    winner: lcpComparison.winner,
                    comparisons: significanceComparisons
                }
            };
            await renderChart(browser, 'lcp-boxplot.png', {
                type: 'boxplot',
                data: {
                    labels: variants.map(variant => variant.toUpperCase()),
                    datasets: [
                        {
                            label: 'LCP Distribution',
                            data: variants.map(variant => getRawMetricValues(rawResults, variant, 'lcp', primaryNetwork)),
                            backgroundColor: variants.map(variant => colors[variant]),
                            borderColor: variants.map(variant => colors[variant])
                        }
                    ]
                },
                options: {
                    plugins: boxplotPlugins,
                    scales: {
                        y: {
                            title: { display: true, text: 'LCP (ms)', color: textColor },
                            grid: { color: gridColor },
                            border: { display: false },
                            ticks: { color: textColor, font: { size: 12 } }
                        },
                        x: {
                            grid: { display: false },
                            ticks: { color: textColor, font: { size: 12 } }
                        }
                    }
                }
            }, [boxplotPluginPath]);
        }
        else {
            console.warn('Skipping box plot: missing comparison data or box plot plugin.');
        }
        if (lcpComparison) {
            const winner = lcpComparison.winner;
            const forestEntries = variants
                .filter(variant => variant !== winner)
                .map(variant => {
                const group1 = getRawMetricValues(rawResults, winner, 'lcp', primaryNetwork);
                const group2 = getRawMetricValues(rawResults, variant, 'lcp', primaryNetwork);
                const d = calculateCohenD(group1, group2);
                const n1 = group1.length;
                const n2 = group2.length;
                const denom = n1 + n2 - 2;
                const se = (n1 > 0 && n2 > 0 && denom > 0)
                    ? Math.sqrt((n1 + n2) / (n1 * n2) + (d * d) / (2 * denom))
                    : 0;
                const ciLow = d - 1.96 * se;
                const ciHigh = d + 1.96 * se;
                return {
                    label: `${variant.toUpperCase()} vs ${winner.toUpperCase()}`,
                    d,
                    ciLow,
                    ciHigh
                };
            });
            const forestSampleSubtitle = sampleSubtitle;
            const forestScript = `
        const canvas = document.getElementById('chart');
        const ctx = canvas.getContext('2d');
        const entries = ${JSON.stringify(forestEntries)};
        const subtitle = ${JSON.stringify(forestSampleSubtitle)};

        function calculateLayout() {
          const maxLabel = Math.max(...entries.map(entry => entry.label.length), 10);
          const left = Math.max(140, maxLabel * 7 + 24);
          const top = 80;
          const right = 40;
          const bottom = 40;
          return { padding: { top, right, bottom, left } };
        }

        const layout = calculateLayout();
        const padding = layout.padding;
        const plotWidth = canvas.width - padding.left - padding.right;
        const plotHeight = canvas.height - padding.top - padding.bottom;
        const rowHeight = plotHeight / entries.length;

        const min = Math.min(...entries.map(entry => entry.ciLow), -1);
        const max = Math.max(...entries.map(entry => entry.ciHigh), 1);

        function xPos(value) {
          return padding.left + ((value - min) / (max - min || 1)) * plotWidth;
        }

        ctx.fillStyle = '${textColor}';
        ctx.font = '16px ${fontFamily}';
        ctx.fillText('Effect Size Forest Plot (LCP)', padding.left, 30);
        ctx.fillStyle = '${subtitleColor}';
        ctx.font = '12px ${fontFamily}';
        ctx.fillText(subtitle, padding.left, 50);

        const zeroX = xPos(0);
        ctx.strokeStyle = '#7f8c8d';
        ctx.beginPath();
        ctx.moveTo(zeroX, padding.top - 10);
        ctx.lineTo(zeroX, padding.top + plotHeight + 10);
        ctx.stroke();

        const thresholds = [
          { label: 'Small', value: 0.2, color: '#f39c12' },
          { label: 'Medium', value: 0.5, color: '#e67e22' },
          { label: 'Large', value: 0.8, color: '#e74c3c' }
        ];

        thresholds.forEach(threshold => {
          const x = xPos(threshold.value);
          ctx.save();
          ctx.strokeStyle = threshold.color;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(x, padding.top - 10);
          ctx.lineTo(x, padding.top + plotHeight + 10);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = threshold.color;
          ctx.font = '11px ${fontFamily}';
          ctx.fillText(threshold.label, x + 4, padding.top - 16);
          ctx.restore();
        });

        entries.forEach((entry, index) => {
          const y = padding.top + index * rowHeight + rowHeight / 2;
          ctx.fillStyle = '${textColor}';
          ctx.font = '12px ${fontFamily}';
          ctx.fillText(entry.label, 10, y + 4);
          ctx.strokeStyle = '${colors.rsc}';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(xPos(entry.ciLow), y);
          ctx.lineTo(xPos(entry.ciHigh), y);
          ctx.stroke();
          ctx.fillStyle = '${colors.rsc}';
          ctx.beginPath();
          ctx.arc(xPos(entry.d), y, 4, 0, Math.PI * 2);
          ctx.fill();
        });
      `;
            await renderCustomCanvas(browser, 'effect-size-forest.png', forestScript);
        }
        const powerSamples = Array.from({ length: 46 }, (_, i) => i + 5);
        const powerValues = powerSamples.map(n => calculatePower(0.5, n));
        await renderChart(browser, 'power-curve.png', {
            type: 'line',
            data: {
                labels: powerSamples.map(String),
                datasets: [
                    {
                        label: 'Power (d=0.5)',
                        data: powerValues,
                        borderColor: '#1abc9c',
                        backgroundColor: 'rgba(26, 188, 156, 0.2)',
                        fill: true,
                        tension: 0.3
                    }
                ]
            },
            options: {
                plugins: {
                    legend: { position: 'top' },
                    title: { display: true, text: 'Power Analysis Curve', color: textColor },
                    subtitle: {
                        display: true,
                        text: 'Analytical curve (no measurement sample size)',
                        font: { size: 12, style: 'italic', family: fontFamily },
                        color: subtitleColor,
                        padding: { bottom: 8 }
                    }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'Sample Size (per group)', color: textColor },
                        grid: { display: false },
                        ticks: { color: textColor, font: { size: 12 } }
                    },
                    y: {
                        title: { display: true, text: 'Power', color: textColor },
                        min: 0,
                        max: 1,
                        grid: { color: gridColor },
                        border: { display: false },
                        ticks: { color: textColor, font: { size: 12 } }
                    }
                }
            }
        });
    }
    finally {
        await browser.close();
    }
    console.warn('Skipping treemaps: bundle analysis moved to @next/bundle-analyzer.');
    console.log('Charts generated.');
}
main().catch(error => {
    console.error('Chart generation failed:', error);
    process.exit(1);
});
