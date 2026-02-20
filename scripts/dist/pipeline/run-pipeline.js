import { spawn } from 'node:child_process';
const steps = [
    { name: 'measure', command: 'bun', args: ['scripts/pipeline/measure-all.ts'] },
    { name: 'validate', command: 'bun', args: ['scripts/pipeline/validate-results.ts'] },
    { name: 'analyze', command: 'bun', args: ['scripts/pipeline/compare-variants.ts'] },
    { name: 'stats:test', command: 'bun', args: ['scripts/pipeline/statistical-tests.ts'] },
    { name: 'outliers', command: 'bun', args: ['scripts/pipeline/outlier-detection.ts'] },
    { name: 'export:csv', command: 'bun', args: ['scripts/pipeline/export-csv.ts'] },
    { name: 'visualize', command: 'bun', args: ['scripts/pipeline/generate-charts.ts'] },
    { name: 'report', command: 'bun', args: ['scripts/pipeline/create-report.ts'] }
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
