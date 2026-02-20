import { config } from './config';
import { writeJson, getVariantUrl } from './utils';
import path from 'node:path';

interface ResourceFile {
  url: string;
  size: number;
}

interface TransferSizeResult {
  variant: string;
  timestamp: string;
  url: string;
  htmlSize: number;
  jsFiles: ResourceFile[];
  cssFiles: ResourceFile[];
  jsTotalSize: number;
  cssTotalSize: number;
  totalSize: number;
  jsToHtmlRatio: number;
  jsFileCount: number;
  cssFileCount: number;
  contentInHtml: boolean;
}

function extractScriptSrcs(html: string): string[] {
  const urls: string[] = [];
  const regex = /<script\b[^>]*>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const tag = match[0];
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (srcMatch) {
      urls.push(srcMatch[1]);
    }
  }
  return urls;
}

function extractStylesheetHrefs(html: string): string[] {
  const urls: string[] = [];
  const regex = /<link\b[^>]*>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const tag = match[0];
    if (/\brel=["']stylesheet["']/i.test(tag)) {
      const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
      if (hrefMatch) {
        urls.push(hrefMatch[1]);
      }
    }
  }
  return urls;
}

async function fetchResourceSize(baseUrl: string, resourceUrl: string): Promise<number> {
  const fullUrl = resourceUrl.startsWith('http') ? resourceUrl : `${baseUrl}${resourceUrl}`;
  const response = await fetch(fullUrl);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${fullUrl}`);
  }
  const buffer = await response.arrayBuffer();
  return buffer.byteLength;
}

async function measureVariant(variant: typeof config.variants[number]): Promise<TransferSizeResult> {
  const url = getVariantUrl(config.serverUrl, variant);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  const html = await response.text();
  const htmlSize = new TextEncoder().encode(html).length;

  const scriptSrcs = extractScriptSrcs(html);
  const stylesheetHrefs = extractStylesheetHrefs(html);

  const baseUrl = `${config.serverUrl}:${variant.port}`;

  const jsFiles: ResourceFile[] = [];
  for (const src of scriptSrcs) {
    try {
      const size = await fetchResourceSize(baseUrl, src);
      jsFiles.push({ url: src, size });
    } catch (e) {
      console.warn(`Failed to fetch JS ${src}`);
    }
  }

  const cssFiles: ResourceFile[] = [];
  for (const href of stylesheetHrefs) {
    try {
      const size = await fetchResourceSize(baseUrl, href);
      cssFiles.push({ url: href, size });
    } catch (e) {
      console.warn(`Failed to fetch CSS ${href}`);
    }
  }

  const jsTotalSize = jsFiles.reduce((sum, f) => sum + f.size, 0);
  const cssTotalSize = cssFiles.reduce((sum, f) => sum + f.size, 0);

  const productCardCount = (html.match(/product-card/gi) || []).length;
  const contentInHtml = productCardCount >= 5;

  return {
    variant: variant.name,
    timestamp: new Date().toISOString(),
    url,
    htmlSize,
    jsFiles,
    cssFiles,
    jsTotalSize,
    cssTotalSize,
    totalSize: htmlSize + jsTotalSize + cssTotalSize,
    jsToHtmlRatio: htmlSize > 0 ? jsTotalSize / htmlSize : 0,
    jsFileCount: jsFiles.length,
    cssFileCount: cssFiles.length,
    contentInHtml,
  };
}

function formatKB(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function main(): Promise<void> {
  const results: TransferSizeResult[] = [];

  for (const variant of config.variants) {
    console.log(`Measuring ${variant.name}...`);
    const result = await measureVariant(variant);
    results.push(result);
    console.log(`  HTML: ${formatKB(result.htmlSize)}, JS: ${formatKB(result.jsTotalSize)}, Total: ${formatKB(result.totalSize)}`);
  }

  const outputPath = path.join(config.paths.lighthouse.raw, 'transfer-sizes.json');
  await writeJson(outputPath, results);
  console.log(`\nSaved to ${outputPath}`);
}

main().catch((error) => {
  console.error('Transfer size measurement failed:', error);
  process.exit(1);
});
