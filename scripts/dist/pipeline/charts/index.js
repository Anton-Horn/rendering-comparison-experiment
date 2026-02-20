import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';
import { theme } from './theme';
import { chartSpecs } from './specs';
import { launchBrowser, renderChart as baseRenderChart, renderCustomCanvas as baseRenderCustomCanvas } from './render';
async function loadRawResults() {
    const files = await readdir(config.paths.lighthouse.raw);
    const results = [];
    for (const file of files) {
        if (!file.endsWith('.json')) {
            continue;
        }
        const content = await readFile(path.join(config.paths.lighthouse.raw, file), 'utf8');
        results.push(JSON.parse(content));
    }
    return results;
}
export async function generateCharts() {
    const aggregatedPath = path.join(config.paths.lighthouse.processed, 'aggregated.json');
    const comparisonPath = path.join(config.paths.lighthouse.processed, 'comparison.json');
    const aggregated = JSON.parse(await readFile(aggregatedPath, 'utf8'));
    const comparisons = JSON.parse(await readFile(comparisonPath, 'utf8'));
    const rawResults = await loadRawResults();
    const ctx = {
        aggregated,
        comparisons,
        rawResults,
        primaryNetwork: config.primaryNetwork,
        runs: config.runs
    };
    const browser = await launchBrowser();
    try {
        const renderChart = (browserInstance, name, chartConfig, extraScripts = []) => baseRenderChart(browserInstance, theme, config.paths.lighthouse.charts, name, chartConfig, extraScripts);
        const renderCustomCanvas = (browserInstance, name, drawScript) => baseRenderCustomCanvas(browserInstance, theme, config.paths.lighthouse.charts, name, drawScript);
        for (const spec of chartSpecs) {
            await spec.render({
                browser,
                ctx,
                theme,
                renderChart,
                renderCustomCanvas
            });
        }
    }
    finally {
        await browser.close();
    }
    console.log('Charts generated.');
}
