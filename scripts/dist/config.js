const variants = [
    { name: 'rsc', path: '/rsc/products', port: 80 },
    { name: 'ssr', path: '/ssr/products', port: 80 },
    { name: 'isr', path: '/isr/products', port: 80 },
    { name: 'csr', path: '/csr/products', port: 80 }
];
export const config = {
    serverUrl: process.env.SERVER_URL || 'http://localhost',
    variants,
    runs: Number(process.env.RUNS || 30),
    warmupRuns: Number(process.env.WARMUP_RUNS || 2),
    lighthouse: {
        extends: 'lighthouse:default',
        settings: {
            onlyCategories: ['performance', 'seo'],
            formFactor: 'desktop',
            screenEmulation: { disabled: true }
        }
    },
    paths: {
        raw: './results/raw',
        processed: './results/processed',
        charts: './results/charts'
    }
};
