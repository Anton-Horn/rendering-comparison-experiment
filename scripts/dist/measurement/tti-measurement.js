import puppeteer from 'puppeteer';
import { networkToPuppeteer } from './utils';
export async function measureTti(url, network) {
    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox']
    });
    try {
        const page = await browser.newPage();
        await page.setCacheEnabled(false);
        await page.emulateNetworkConditions(networkToPuppeteer(network));
        await page.evaluateOnNewDocument(() => {
            const w = window;
            w.__TTI_DATA__ = { complete: false };
            performance.mark('html-parsed');
            window.addEventListener('DOMContentLoaded', () => {
                performance.mark('hydration-start');
            });
            window.addEventListener('load', () => {
                const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 0));
                schedule(() => {
                    performance.mark('interactive');
                    const measure = performance.measure('tti', 'html-parsed', 'interactive');
                    w.__TTI_DATA__ = {
                        complete: true,
                        tti: measure.duration,
                        marks: performance.getEntriesByType('mark').map(entry => ({
                            name: entry.name,
                            startTime: entry.startTime
                        }))
                    };
                });
            });
        });
        await page.goto(url, { waitUntil: 'load' });
        const ttiData = await page.evaluate(() => {
            return new Promise((resolve, reject) => {
                const start = Date.now();
                const timeout = 10000;
                const checkData = () => {
                    const data = window.__TTI_DATA__;
                    if (data?.complete && typeof data.tti === 'number') {
                        resolve({ tti: data.tti, marks: data.marks || [] });
                        return;
                    }
                    if (Date.now() - start > timeout) {
                        reject(new Error('Timed out waiting for TTI data'));
                        return;
                    }
                    setTimeout(checkData, 100);
                };
                checkData();
            });
        });
        return ttiData;
    }
    finally {
        await browser.close();
    }
}
