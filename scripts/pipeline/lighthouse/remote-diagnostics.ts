import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import type { Metrics } from './types';
import { config } from './config';
import { getChromeExecutablePath, getVariantUrl } from './utils';

type CheckResult = {
  name: string;
  ok: boolean;
  details?: string;
};

type DiagnosticMetrics = Record<keyof Metrics, number | null>;

type LighthouseDiagnostics = {
  requestedUrl: string;
  finalUrl?: string;
  runtimeError?: string;
  runWarnings: string[];
  metrics: DiagnosticMetrics;
};

type LighthouseLhr = {
  audits?: Record<string, { numericValue?: number | null }>;
  categories?: {
    performance?: { score?: number | null };
    seo?: { score?: number | null };
  };
  finalUrl?: string;
  runtimeError?: { code?: string; message?: string };
  runWarnings?: string[];
};

const PRODUCT_REGEX = /class="product-card"/;
const FETCH_TIMEOUT_MS = 15000;
const DEFAULT_CHROME_FLAGS = [
  '--headless',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-setuid-sandbox',
  '--disable-web-security'
];

function getChromeFlags(serverUrl: string): string[] {
  const baseFlags = [...DEFAULT_CHROME_FLAGS];

  if (!serverUrl.includes('localhost') && !serverUrl.includes('127.0.0.1')) {
    baseFlags.push(`--unsafely-treat-insecure-origin-as-secure=${serverUrl}`);
  }

  const raw = process.env.CHROME_FLAGS;
  if (raw) {
    return raw
      .split(',')
      .map(flag => flag.trim())
      .filter(Boolean);
  }

  return baseFlags;
}

function getSelectedVariants() {
  const raw = process.env.VARIANTS;
  if (!raw) {
    return config.variants;
  }
  const requested = new Set(
    raw
      .split(',')
      .map(value => value.trim().toLowerCase())
      .filter(Boolean)
  );
  return config.variants.filter(variant => requested.has(variant.name));
}

function formatResult(result: CheckResult): string {
  const status = result.ok ? 'OK' : 'FAIL';
  return result.details ? `[${status}] ${result.name}: ${result.details}` : `[${status}] ${result.name}`;
}

async function fetchText(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<{ status: number; ok: boolean; text: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'follow' });
    const text = await response.text();
    return { status: response.status, ok: response.ok, text };
  } finally {
    clearTimeout(timeout);
  }
}

async function checkEndpoint(name: string, url: string): Promise<CheckResult> {
  try {
    const { status, ok } = await fetchText(url);
    if (!ok) {
      return { name, ok: false, details: `HTTP ${status}` };
    }
    return { name, ok: true };
  } catch (error) {
    return { name, ok: false, details: error instanceof Error ? error.message : String(error) };
  }
}

async function checkJsonEndpoint(name: string, url: string): Promise<CheckResult> {
  try {
    const { status, ok, text } = await fetchText(url);
    if (!ok) {
      return { name, ok: false, details: `HTTP ${status}` };
    }
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { name, ok: false, details: 'Unexpected JSON payload' };
    }
    return { name, ok: true };
  } catch (error) {
    return { name, ok: false, details: error instanceof Error ? error.message : String(error) };
  }
}

async function checkVariantHtml(
  variantName: string,
  url: string,
  expectProductNames: boolean
): Promise<CheckResult> {
  try {
    const { status, ok, text } = await fetchText(url);
    if (!ok) {
      return { name: `${variantName} HTML`, ok: false, details: `HTTP ${status}` };
    }

    const hasProductNames = PRODUCT_REGEX.test(text);
    if (expectProductNames && !hasProductNames) {
      return { name: `${variantName} HTML`, ok: false, details: 'Missing product names in HTML' };
    }
    if (!expectProductNames && hasProductNames) {
      return { name: `${variantName} HTML`, ok: false, details: 'Unexpected product names in HTML' };
    }
    return { name: `${variantName} HTML`, ok: true };
  } catch (error) {
    return { name: `${variantName} HTML`, ok: false, details: error instanceof Error ? error.message : String(error) };
  }
}

function readAuditNumericValue(lhr: LighthouseLhr, auditId: string): number | null {
  const value = lhr.audits?.[auditId]?.numericValue;
  if (value === null || value === undefined) {
    return null;
  }
  return Number.isFinite(value) ? value : null;
}

function readScore(lhr: LighthouseLhr, category: 'performance' | 'seo'): number | null {
  const score = lhr.categories?.[category]?.score;
  if (score === null || score === undefined) {
    return null;
  }
  return Number.isFinite(score) ? score * 100 : null;
}

async function runLighthouseDiagnostics(url: string): Promise<LighthouseDiagnostics> {
  const chromePath = await getChromeExecutablePath();
  const chromeFlags = getChromeFlags(config.serverUrl);
  const chrome = await chromeLauncher.launch({
    chromePath,
    chromeFlags
  });

  try {
    const result = await lighthouse(url, {
      port: chrome.port,
      output: 'json',
      logLevel: 'info'
    }, {
      extends: config.lighthouse.extends,
      settings: {
        ...config.lighthouse.settings,
        throttlingMethod: 'provided',
        screenEmulation: {
          mobile: false,
          width: 1350,
          height: 940,
          deviceScaleFactor: 1,
          disabled: false
        },
        maxWaitForLoad: 45000,
        maxWaitForFcp: 30000
      }
    });

    if (!result?.lhr) {
      return {
        requestedUrl: url,
        runWarnings: [],
        metrics: {
          ttfb: null,
          fcp: null,
          lcp: null,
          tti: null,
          tbt: null,
          cls: null,
          speedIndex: null,
          performanceScore: null,
          seoScore: null
        }
      };
    }

    const { lhr } = result as { lhr: LighthouseLhr };
    const metrics: DiagnosticMetrics = {
      ttfb: readAuditNumericValue(lhr, 'server-response-time'),
      fcp: readAuditNumericValue(lhr, 'first-contentful-paint'),
      lcp: readAuditNumericValue(lhr, 'largest-contentful-paint'),
      tti: readAuditNumericValue(lhr, 'interactive'),
      tbt: readAuditNumericValue(lhr, 'total-blocking-time'),
      cls: readAuditNumericValue(lhr, 'cumulative-layout-shift'),
      speedIndex: readAuditNumericValue(lhr, 'speed-index'),
      performanceScore: readScore(lhr, 'performance'),
      seoScore: readScore(lhr, 'seo')
    };

    const runtimeError = lhr.runtimeError
      ? `${lhr.runtimeError.code ?? 'unknown'}: ${lhr.runtimeError.message ?? 'runtime error'}`
      : undefined;

    return {
      requestedUrl: url,
      finalUrl: lhr.finalUrl,
      runtimeError,
      runWarnings: lhr.runWarnings ?? [],
      metrics
    };
  } finally {
    await chrome.kill();
  }
}

function describeMetrics(metrics: DiagnosticMetrics): string {
  const entries = Object.entries(metrics)
    .map(([key, value]) => `${key}=${value ?? 'null'}`)
    .join(', ');
  return entries;
}

function hasCriticalZeros(metrics: DiagnosticMetrics): boolean {
  const critical = [
    metrics.ttfb,
    metrics.fcp,
    metrics.lcp,
    metrics.tti,
    metrics.speedIndex,
    metrics.performanceScore,
    metrics.seoScore
  ];
  return critical.every(value => value === 0);
}

function hasMissingCritical(metrics: DiagnosticMetrics): boolean {
  const critical = [
    metrics.ttfb,
    metrics.fcp,
    metrics.lcp,
    metrics.tti,
    metrics.speedIndex,
    metrics.performanceScore,
    metrics.seoScore
  ];
  return critical.some(value => value === null);
}

async function runDiagnostics(): Promise<void> {
  const issues: string[] = [];
  const results: CheckResult[] = [];
  const variants = getSelectedVariants();

  results.push(await checkEndpoint('nginx health', `${config.serverUrl}/nginx-health`));
  results.push(await checkJsonEndpoint('api products', `${config.serverUrl}/api/products?limit=5`));

  for (const variant of variants) {
    const url = getVariantUrl(config.serverUrl, variant);
    const expectsProductNames = variant.name !== 'csr';
    results.push(await checkVariantHtml(variant.name, url, expectsProductNames));
  }

  results.forEach(result => console.log(formatResult(result)));
  results
    .filter(result => !result.ok)
    .forEach(result => issues.push(`${result.name}: ${result.details ?? 'failed'}`));

  for (const variant of variants) {
    const url = getVariantUrl(config.serverUrl, variant);
    const diagnostics = await runLighthouseDiagnostics(url);
    console.log(`Lighthouse ${variant.name}: ${diagnostics.finalUrl ?? diagnostics.requestedUrl}`);
    console.log(`  metrics: ${describeMetrics(diagnostics.metrics)}`);

    if (diagnostics.runtimeError) {
      issues.push(`Lighthouse ${variant.name}: ${diagnostics.runtimeError}`);
      console.log(`  runtimeError: ${diagnostics.runtimeError}`);
    }
    if (diagnostics.runWarnings.length > 0) {
      issues.push(`Lighthouse ${variant.name}: ${diagnostics.runWarnings.join('; ')}`);
      console.log(`  warnings: ${diagnostics.runWarnings.join('; ')}`);
    }
    if (hasMissingCritical(diagnostics.metrics)) {
      issues.push(`Lighthouse ${variant.name}: Missing critical metrics`);
    }
    if (hasCriticalZeros(diagnostics.metrics)) {
      issues.push(`Lighthouse ${variant.name}: Critical metrics are zero`);
    }
  }

  if (issues.length > 0) {
    console.error('Diagnostics detected issues:');
    issues.forEach(issue => console.error(`- ${issue}`));
    process.exit(1);
  }

  console.log('Diagnostics passed.');
}

runDiagnostics().catch(error => {
  console.error('Diagnostics failed:', error);
  process.exit(1);
});
