import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config';
function isValidDate(value) {
    return !Number.isNaN(Date.parse(value));
}
async function main() {
    const files = await readdir(config.paths.raw);
    const jsonFiles = files.filter(file => file.endsWith('.json'));
    const expected = config.variants.length * config.runs;
    console.log(`Expected: ${expected} files`);
    console.log(`Found: ${jsonFiles.length} JSON files`);
    const issues = [];
    const seen = new Set();
    const variantNames = new Set(config.variants.map(variant => variant.name));
    const expectedKeys = new Set();
    let ignoredFiles = 0;
    const ignoredExamples = [];
    for (const variant of config.variants) {
        for (let run = 1; run <= config.runs; run += 1) {
            expectedKeys.add(`${variant.name}|${run}`);
        }
    }
    for (const file of jsonFiles) {
        const result = JSON.parse(await readFile(path.join(config.paths.raw, file), 'utf8'));
        if (!result.variant || !result.metrics) {
            issues.push(`${file}: Missing required fields`);
            continue;
        }
        if (!variantNames.has(result.variant)) {
            ignoredFiles += 1;
            if (ignoredExamples.length < 5) {
                ignoredExamples.push(file);
            }
            continue;
        }
        if (!Number.isFinite(result.run) || result.run <= 0) {
            issues.push(`${file}: Invalid run number ${result.run}`);
        }
        else if (result.run > config.runs) {
            issues.push(`${file}: Run number exceeds configured runs (${result.run} > ${config.runs})`);
        }
        const key = `${result.variant}|${result.run}`;
        if (seen.has(key)) {
            issues.push(`${file}: Duplicate run detected (${key})`);
        }
        else {
            seen.add(key);
        }
        if (!isValidDate(result.timestamp)) {
            issues.push(`${file}: Invalid timestamp`);
        }
        if (result.metrics.ttfb < 0) {
            issues.push(`${file}: Negative TTFB`);
        }
        if (result.metrics.fcp < 0) {
            issues.push(`${file}: Negative FCP`);
        }
        if (result.metrics.lcp < 0) {
            issues.push(`${file}: Negative LCP`);
        }
        if (result.metrics.cls < 0 || result.metrics.cls > 1) {
            issues.push(`${file}: Invalid CLS`);
        }
        if (result.metrics.seoScore < 0 || result.metrics.seoScore > 100) {
            issues.push(`${file}: Invalid SEO score`);
        }
        expectedKeys.delete(key);
    }
    if (expectedKeys.size > 0) {
        const missing = Array.from(expectedKeys).slice(0, 10);
        issues.push(`Missing ${expectedKeys.size} expected measurements (e.g. ${missing.join(', ')})`);
    }
    if (ignoredFiles > 0) {
        const suffix = ignoredExamples.length > 0 ? ` (e.g. ${ignoredExamples.join(', ')})` : '';
        console.warn(`⚠️ Ignored ${ignoredFiles} measurement files not matching current config${suffix}.`);
    }
    if (issues.length > 0) {
        console.error('Validation issues found:');
        issues.forEach(issue => console.error(`  - ${issue}`));
        process.exit(1);
    }
    console.log('✅ All measurements valid');
}
main().catch(error => {
    console.error('Validation failed:', error);
    process.exit(1);
});
