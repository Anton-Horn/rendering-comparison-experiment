import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import { config } from '../config';
import { getChromeExecutablePath } from './utils';
function validateMetrics(metrics, url) {
    if (metrics.ttfb < 0 || metrics.ttfb > 30000) {
        throw new Error(`Invalid TTFB: ${metrics.ttfb}ms for ${url}`);
    }
    if (metrics.fcp < 0 || metrics.fcp > 60000) {
        throw new Error(`Invalid FCP: ${metrics.fcp}ms for ${url}`);
    }
    if (metrics.lcp < 0 || metrics.lcp > 60000) {
        throw new Error(`Invalid LCP: ${metrics.lcp}ms for ${url}`);
    }
    if (metrics.tti < 0 || metrics.tti > 60000) {
        throw new Error(`Invalid TTI: ${metrics.tti}ms for ${url}`);
    }
    if (metrics.tbt < 0 || metrics.tbt > 60000) {
        throw new Error(`Invalid TBT: ${metrics.tbt}ms for ${url}`);
    }
    if (metrics.cls < 0 || metrics.cls > 1) {
        throw new Error(`Invalid CLS: ${metrics.cls} for ${url}`);
    }
    if (metrics.fcp < metrics.ttfb) {
        console.warn(`Warning: FCP before TTFB for ${url}`);
    }
    if (metrics.lcp < metrics.fcp) {
        console.warn(`Warning: LCP before FCP for ${url}`);
    }
    if (metrics.tti < metrics.lcp) {
        console.warn(`Warning: TTI before LCP for ${url}`);
    }
    if (metrics.performanceScore < 0 || metrics.performanceScore > 100) {
        throw new Error(`Invalid performance score: ${metrics.performanceScore} for ${url}`);
    }
    if (metrics.seoScore < 0 || metrics.seoScore > 100) {
        throw new Error(`Invalid SEO score: ${metrics.seoScore} for ${url}`);
    }
}
export async function runLighthouse(url) {
    const chromePath = getChromeExecutablePath();
    const chrome = await chromeLauncher.launch({
        ...(chromePath ? { chromePath } : {}),
        chromeFlags: ['--headless=new', '--disable-gpu', '--no-sandbox']
    });
    try {
        const result = await lighthouse(url, {
            port: chrome.port,
            output: 'json',
            logLevel: 'error'
        }, {
            extends: config.lighthouse.extends,
            settings: {
                ...config.lighthouse.settings,
                throttlingMethod: 'provided'
            }
        });
        if (!result?.lhr) {
            throw new Error('Lighthouse run failed to produce results.');
        }
        const { lhr } = result;
        const metrics = {
            ttfb: lhr.audits['server-response-time'].numericValue || 0,
            fcp: lhr.audits['first-contentful-paint'].numericValue || 0,
            lcp: lhr.audits['largest-contentful-paint'].numericValue || 0,
            tti: lhr.audits['interactive'].numericValue || 0,
            tbt: lhr.audits['total-blocking-time'].numericValue || 0,
            cls: lhr.audits['cumulative-layout-shift'].numericValue || 0,
            speedIndex: lhr.audits['speed-index'].numericValue || 0,
            performanceScore: (lhr.categories.performance.score || 0) * 100,
            seoScore: (lhr.categories.seo.score || 0) * 100
        };
        validateMetrics(metrics, url);
        return metrics;
    }
    finally {
        await chrome.kill();
    }
}
