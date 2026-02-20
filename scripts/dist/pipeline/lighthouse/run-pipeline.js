/**
 * @deprecated This file is deprecated. Use the npm scripts instead:
 *   - bun run pipeline:measure - Run Lighthouse measurements
 *   - bun run pipeline:analyze - Run Python analysis (statistics, CSV, charts)
 *   - bun run pipeline:full    - Run both measurement and analysis
 *
 * The analysis pipeline has been migrated to Python for better statistical
 * analysis using scipy and visualization using matplotlib.
 */
import { spawn } from 'node:child_process';
const steps = [
    { name: 'measure', command: 'bun', args: ['scripts/pipeline/lighthouse/measure-all.ts'] },
    { name: 'analyze', command: 'python', args: ['-m', 'scripts.pipeline.python', 'all'] }
];
function runStep(step) {
    return new Promise((resolve, reject) => {
        const proc = spawn(step.command, step.args, {
            stdio: 'inherit',
            env: process.env
        });
        proc.on('error', reject);
        proc.on('close', code => {
            if (code === 0) {
                resolve();
            }
            else {
                reject(new Error(`${step.name} failed with exit code ${code}`));
            }
        });
    });
}
async function main() {
    console.log('Running pipeline steps:');
    console.log(steps.map(step => `- ${step.name}`).join('\n'));
    for (const step of steps) {
        console.log(`\n--- ${step.name} ---`);
        await runStep(step);
    }
    console.log('\nPipeline complete.');
}
main().catch(error => {
    console.error('Pipeline failed:', error);
    process.exit(1);
});
