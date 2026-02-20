import { resolveNetworkProfiles, resolvePrimaryNetwork } from './network-profiles';
const DEFAULT_SERVER_URL = 'http://localhost';
function normalizeServerUrl(value) {
    let parsed;
    try {
        parsed = new URL(value);
    }
    catch {
        throw new Error(`Invalid SERVER_URL: ${value}`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error(`SERVER_URL must start with http:// or https:// (received ${value})`);
    }
    if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
        throw new Error(`SERVER_URL must not include a path, query, or hash (received ${value})`);
    }
    return `${parsed.protocol}//${parsed.host}`;
}
const variants = [
    { name: 'rsc', path: '/rsc/products/', port: 80 },
    { name: 'ssr', path: '/ssr/products/', port: 80 },
    { name: 'isr', path: '/isr/products/', port: 80 },
    { name: 'csr', path: '/csr/products/', port: 80 }
];
const networkProfiles = resolveNetworkProfiles();
const primaryNetwork = resolvePrimaryNetwork(process.env.PRIMARY_NETWORK, networkProfiles);
export const config = {
    serverUrl: normalizeServerUrl(process.env.SERVER_URL || DEFAULT_SERVER_URL),
    variants,
    runs: Number(process.env.RUNS || 30),
    warmupRuns: Number(process.env.WARMUP_RUNS || 2),
    networkProfiles,
    primaryNetwork,
    isRemote: Boolean(process.env.SERVER_URL && !process.env.SERVER_URL.includes('localhost')),
    lighthouse: {
        extends: 'lighthouse:default',
        settings: {
            onlyCategories: ['performance', 'seo'],
            formFactor: 'desktop',
            screenEmulation: {
                mobile: false,
                width: 1350,
                height: 940,
                deviceScaleFactor: 1,
                disabled: false
            }
        }
    },
    paths: {
        lighthouse: {
            raw: './results/lighthouse/raw',
            processed: './results/lighthouse/processed',
            charts: './results/lighthouse/charts'
        }
    }
};
