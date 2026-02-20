import puppeteer from 'puppeteer';
import { getChromeExecutablePath } from './utils';
export async function measureHtmlSize(url) {
    const executablePath = getChromeExecutablePath();
    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox'],
        ...(executablePath ? { executablePath } : {})
    });
    try {
        const page = await browser.newPage();
        await page.setCacheEnabled(false);
        const response = await page.goto(url, { waitUntil: 'load' });
        if (!response) {
            throw new Error(`Failed to load ${url}`);
        }
        const htmlBuffer = await response.buffer();
        return htmlBuffer.length;
    }
    finally {
        await browser.close();
    }
}
