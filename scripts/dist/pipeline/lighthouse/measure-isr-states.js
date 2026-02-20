import path from 'node:path';
import { config } from './config';
import { runLighthouse } from './runner';
import { delay, ensureDir, formatRunId, writeJson } from './utils';
const ISR_RUNS = Number(process.env.ISR_RUNS || 10);
const ISR_REVALIDATE = Number(process.env.ISR_REVALIDATE || 60);
const SERVER_URL = process.env.SERVER_URL || 'http://localhost';
const OUTPUT_DIR = config.paths.lighthouse.raw;
const FRESH_STALE_URL = `${SERVER_URL}:80/isr/product/1/`;
const MISS_ID_START = 101;
function getMissUrl(run) {
    return `${SERVER_URL}:80/isr/product/${MISS_ID_START + run - 1}/`;
}
function getMeasureUrl(state, run) {
    return state === 'miss' ? getMissUrl(run) : FRESH_STALE_URL;
}
async function ensureFresh() {
    await fetch(FRESH_STALE_URL).catch(() => { });
    await delay(3000);
    await fetch(FRESH_STALE_URL).catch(() => { });
    await delay(2000);
}
async function prepareState(state, run) {
    switch (state) {
        case 'fresh':
            await ensureFresh();
            break;
        case 'stale':
            await ensureFresh();
            console.log(`  Waiting ${ISR_REVALIDATE + 5}s...`);
            await delay((ISR_REVALIDATE + 5) * 1000);
            break;
        case 'miss':
            break;
    }
}
async function main() {
    await ensureDir(OUTPUT_DIR);
    const states = ['fresh', 'stale', 'miss'];
    const totalMeasurements = states.length * ISR_RUNS;
    let completed = 0;
    console.log(`ISR states: ${ISR_RUNS} runs/state, revalidate=${ISR_REVALIDATE}s\n`);
    await ensureFresh();
    for (const state of states) {
        console.log(`\n[${state.toUpperCase()}]`);
        for (let run = 1; run <= ISR_RUNS; run++) {
            const measureUrl = getMeasureUrl(state, run);
            await prepareState(state, run);
            const metrics = await runLighthouse(measureUrl, config.isRemote, 'desktop');
            const result = {
                variant: 'isr',
                state,
                run,
                networkProfile: 'desktop',
                timestamp: new Date().toISOString(),
                url: measureUrl,
                isRemote: config.isRemote,
                metrics,
            };
            const outputFile = path.join(OUTPUT_DIR, `isr-state-${state}-run-${formatRunId(run)}.json`);
            await writeJson(outputFile, result);
            completed++;
            console.log(`  ${state} ${run}/${ISR_RUNS} (${completed}/${totalMeasurements})`);
            await delay(250);
        }
    }
    console.log(`\nDone. ${completed} results saved.`);
}
main().catch((error) => {
    console.error('ISR state measurement failed:', error);
    process.exit(1);
});
