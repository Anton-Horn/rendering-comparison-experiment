import puppeteer from 'puppeteer';
import { config } from './config';
import { getChromeExecutablePath, getVariantUrl } from './utils';
const PRODUCT_REGEX = /class=\"product-card\"/;
async function verifyHtmlContent() {
    const executablePath = await getChromeExecutablePath();
    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
        executablePath
    });
    const results = [];
    try {
        for (const variant of config.variants) {
            const page = await browser.newPage();
            const url = getVariantUrl(config.serverUrl, variant);
            const response = await page.goto(url, { waitUntil: 'load' });
            if (!response) {
                throw new Error(`Failed to load ${url}`);
            }
            const htmlBuffer = await response.buffer();
            const html = htmlBuffer.toString('utf8');
            const hasProductCards = PRODUCT_REGEX.test(html);
            results.push({
                variant: variant.name,
                hasProductCards,
                htmlSize: htmlBuffer.length
            });
            await page.close();
        }
    }
    finally {
        await browser.close();
    }
    console.table(results);
    const csr = results.find(result => result.variant === 'csr');
    const serverRendered = results.filter(result => result.variant !== 'csr');
    if (csr?.hasProductCards) {
        console.error('ERROR: CSR should NOT contain product cards in HTML.');
        process.exit(1);
    }
    for (const result of serverRendered) {
        if (!result.hasProductCards) {
            console.error(`ERROR: ${result.variant.toUpperCase()} should contain product cards in HTML.`);
            process.exit(1);
        }
    }
    console.log('OK: HTML content validation passed.');
}
verifyHtmlContent().catch(error => {
    console.error('HTML content verification failed:', error);
    process.exit(1);
});
