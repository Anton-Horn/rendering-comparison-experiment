import fs from 'node:fs/promises';
import path from 'node:path';
const variants = ['rsc', 'ssr', 'isr', 'csr'];
function getMetafilePath(variant) {
    const paths = {
        csr: 'apps/frontend-csr/dist/metafile.json',
        rsc: 'apps/frontend-rsc/.next/stats.json',
        ssr: 'apps/frontend-ssr/.next/stats.json',
        isr: 'apps/frontend-isr/.next/stats.json'
    };
    return path.resolve(paths[variant]);
}
function getHtmlCandidates(variant) {
    switch (variant) {
        case 'csr':
            return ['apps/frontend-csr/dist/index.html'];
        case 'isr':
            return [
                'apps/frontend-isr/.next/server/pages/products.html',
                'apps/frontend-isr/.next/server/app/products/page.html',
                'apps/frontend-isr/.next/standalone/.next/server/pages/products.html',
                'apps/frontend-isr/.next/standalone/.next/server/app/products/page.html'
            ];
        case 'ssr':
            return [
                'apps/frontend-ssr/.next/server/pages/products.html',
                'apps/frontend-ssr/.next/server/app/products/page.html',
                'apps/frontend-ssr/.next/standalone/.next/server/pages/products.html',
                'apps/frontend-ssr/.next/standalone/.next/server/app/products/page.html'
            ];
        case 'rsc':
        default:
            return [
                'apps/frontend-rsc/.next/server/app/products/page.html',
                'apps/frontend-rsc/.next/server/pages/products.html',
                'apps/frontend-rsc/.next/standalone/.next/server/app/products/page.html',
                'apps/frontend-rsc/.next/standalone/.next/server/pages/products.html'
            ];
    }
}
async function getHtmlSize(variant) {
    for (const candidate of getHtmlCandidates(variant)) {
        try {
            const stat = await fs.stat(path.resolve(candidate));
            if (stat.isFile()) {
                return stat.size;
            }
        }
        catch {
            continue;
        }
    }
    return 0;
}
function sumByExtension(outputs, extensions) {
    return outputs
        .filter(([filepath]) => extensions.some(ext => filepath.toLowerCase().endsWith(ext)))
        .reduce((sum, [, data]) => sum + (data.bytes || 0), 0);
}
function getFileType(filepath) {
    const normalized = filepath.toLowerCase();
    if (/\.(js|mjs|cjs)$/.test(normalized)) {
        return 'js';
    }
    if (/\.css$/.test(normalized)) {
        return 'css';
    }
    if (/\.(jpg|jpeg|png|gif|webp|svg|avif)$/.test(normalized)) {
        return 'image';
    }
    return 'other';
}
function toOutputs(metafile) {
    if (metafile?.outputs && typeof metafile.outputs === 'object') {
        return Object.entries(metafile.outputs);
    }
    if (Array.isArray(metafile?.assets)) {
        const outputs = [];
        const walk = (asset) => {
            if (!asset) {
                return;
            }
            if (Array.isArray(asset.children)) {
                asset.children.forEach((child) => walk(child));
                return;
            }
            if (asset.name && typeof asset.size === 'number') {
                outputs.push([asset.name, { bytes: asset.size }]);
            }
        };
        metafile.assets.forEach((asset) => walk(asset));
        return outputs;
    }
    if (Array.isArray(metafile?.children)) {
        return metafile.children.flatMap((child) => toOutputs(child));
    }
    return [];
}
async function analyzeBuild(variant) {
    const metafilePath = getMetafilePath(variant);
    const metafile = JSON.parse(await fs.readFile(metafilePath, 'utf-8'));
    const outputs = toOutputs(metafile);
    const htmlSize = await getHtmlSize(variant);
    const jsSize = sumByExtension(outputs, ['.js', '.mjs']);
    const cssSize = sumByExtension(outputs, ['.css']);
    const imageSize = sumByExtension(outputs, ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.avif']);
    const totalSize = htmlSize + jsSize + cssSize + imageSize;
    const breakdown = outputs.map(([filepath, data]) => ({
        path: filepath,
        size: data.bytes || 0,
        type: getFileType(filepath)
    }));
    return {
        variant,
        htmlSize,
        jsSize,
        cssSize,
        imageSize,
        totalSize,
        fileCount: outputs.length,
        breakdown: { files: breakdown }
    };
}
async function main() {
    const results = [];
    for (const variant of variants) {
        console.log(`Analyzing ${variant}...`);
        const stats = await analyzeBuild(variant);
        results.push(stats);
    }
    const outputPath = path.resolve('results/bundle-analysis.json');
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, JSON.stringify(results, null, 2));
    console.table(results.map(result => ({
        Variant: result.variant,
        'HTML (KB)': (result.htmlSize / 1024).toFixed(2),
        'JS (KB)': (result.jsSize / 1024).toFixed(2),
        'CSS (KB)': (result.cssSize / 1024).toFixed(2),
        'Images (KB)': (result.imageSize / 1024).toFixed(2),
        'Total (KB)': (result.totalSize / 1024).toFixed(2),
        Files: result.fileCount
    })));
}
main().catch(error => {
    console.error('Bundle analysis failed:', error);
    process.exit(1);
});
