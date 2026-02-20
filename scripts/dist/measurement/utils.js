import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
export function formatRunId(run) {
    return String(run).padStart(3, '0');
}
export async function ensureDir(dirPath) {
    await mkdir(dirPath, { recursive: true });
}
export async function writeJson(filePath, data) {
    await ensureDir(path.dirname(filePath));
    await writeFile(filePath, JSON.stringify(data, null, 2));
}
export function getVariantUrl(serverUrl, variant) {
    return `${serverUrl}:${variant.port}${variant.path}`;
}
export function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
export function getChromeExecutablePath() {
    const fromEnv = process.env.PUPPETEER_EXECUTABLE_PATH || process.env.CHROME_PATH;
    if (!fromEnv || fromEnv.trim().length === 0) {
        return undefined;
    }
    return fromEnv;
}
