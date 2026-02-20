import path from 'node:path';
import { config } from './config';
import { runLighthouse } from './lighthouse-runner';
import { delay, ensureDir, formatRunId, getVariantUrl, writeJson } from './utils';
import { getNetworkLabel } from './network-profiles';
function shuffleArray(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}
async function measureVariant(variantName, url, run, networkProfile, isRemote = false) {
    const metrics = await runLighthouse(url, isRemote, networkProfile);
    return {
        variant: variantName,
        run,
        networkProfile,
        timestamp: new Date().toISOString(),
        url,
        isRemote,
        metrics
    };
}
async function main() {
    await ensureDir(config.paths.raw);
    const totalRuns = config.runs;
    const warmupRuns = config.warmupRuns;
    for (const networkProfile of config.networkProfiles) {
        console.log(`\nNetwork profile: ${networkProfile} (${getNetworkLabel(networkProfile)})`);
        let recordedRun = 0;
        for (let run = 1; run <= totalRuns + warmupRuns; run += 1) {
            const runId = formatRunId(run);
            const isWarmup = run <= warmupRuns;
            const shuffledVariants = shuffleArray(config.variants);
            console.log(`Run ${runId} (${isWarmup ? 'warmup' : 'recorded'})...`);
            if (!isWarmup) {
                recordedRun += 1;
            }
            const runNumber = isWarmup ? run : recordedRun;
            for (const variant of shuffledVariants) {
                const url = getVariantUrl(config.serverUrl, variant);
                try {
                    const result = await measureVariant(variant.name, url, runNumber, networkProfile, config.isRemote);
                    if (!isWarmup) {
                        const outputFile = path.join(config.paths.raw, `${variant.name}-${networkProfile}${config.isRemote ? '-remote' : ''}-run-${formatRunId(runNumber)}.json`);
                        await writeJson(outputFile, result);
                        console.log(`Saved ${outputFile}`);
                    }
                    else {
                        console.log(`Warmup ${variant.name} run ${runId} complete (not saved).`);
                    }
                }
                catch (error) {
                    console.error(`Run ${runId} failed for ${variant.name}:`, error);
                }
                await delay(250);
            }
        }
    }
}
main().catch(error => {
    console.error('Measurement suite failed:', error);
    process.exit(1);
});
