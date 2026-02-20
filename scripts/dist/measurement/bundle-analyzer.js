import puppeteer from 'puppeteer';
import { networkToPuppeteer } from './utils';
export async function measureBundles(url, network) {
    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox']
    });
    try {
        const page = await browser.newPage();
        await page.setCacheEnabled(false);
        await page.emulateNetworkConditions(networkToPuppeteer(network));
        const response = await page.goto(url, { waitUntil: 'load' });
        if (!response) {
            throw new Error(`Failed to load ${url}`);
        }
        const htmlBuffer = await response.buffer();
        const htmlSize = htmlBuffer.length;
        const resourceSummary = await page.evaluate(() => {
            const entries = performance.getEntriesByType('resource');
            const summary = {
                jsSize: 0,
                cssSize: 0,
                imageSize: 0,
                totalRequests: entries.length + 1
            };
            for (const entry of entries) {
                if (entry.initiatorType === 'script') {
                    summary.jsSize += entry.transferSize || 0;
                }
                else if (entry.initiatorType === 'link') {
                    summary.cssSize += entry.transferSize || 0;
                }
                else if (entry.initiatorType === 'img') {
                    summary.imageSize += entry.transferSize || 0;
                }
            }
            return summary;
        });
        return {
            htmlSize,
            jsSize: resourceSummary.jsSize,
            cssSize: resourceSummary.cssSize,
            imageSize: resourceSummary.imageSize,
            totalRequests: resourceSummary.totalRequests
        };
    }
    finally {
        await browser.close();
    }
}
