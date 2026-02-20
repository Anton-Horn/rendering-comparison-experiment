import { spawn } from 'node:child_process';
const nextApps = ['frontend-rsc', 'frontend-ssr', 'frontend-isr', 'frontend-csr'];
function run(command, args, env) {
    return new Promise((resolve, reject) => {
        const proc = spawn(command, args, {
            stdio: 'inherit',
            env: {
                ...process.env,
                ...env
            }
        });
        proc.on('error', reject);
        proc.on('close', code => {
            if (code === 0) {
                resolve();
            }
            else {
                reject(new Error(`${command} ${args.join(' ')} exited with code ${code}`));
            }
        });
    });
}
async function main() {
    console.log('Bundle analysis uses @next/bundle-analyzer. This will open analyzer tabs in your browser.');
    console.log('Running analyzer builds for: ' + nextApps.join(', '));
    for (const app of nextApps) {
        console.log(`\n--- ${app} ---`);
        await run('bun', ['run', '--filter', `./apps/${app}`, 'build'], {
            ANALYZE: 'true'
        });
    }
    console.log('\nDone. Inspect the opened bundle analyzer reports for client and server bundles.');
}
main().catch(error => {
    console.error('Bundle analyzer run failed:', error);
    process.exit(1);
});
