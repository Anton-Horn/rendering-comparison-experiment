import { access } from 'node:fs/promises';
export async function fileExists(filePath) {
    try {
        await access(filePath);
        return true;
    }
    catch {
        return false;
    }
}
export function withAlpha(hexColor, alpha) {
    const hex = hexColor.replace('#', '');
    if (hex.length !== 6) {
        return hexColor;
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
export function formatSampleSizeSubtitle(counts, orderedKeys) {
    const values = Object.values(counts).filter(value => value > 0);
    const uniqueValues = new Set(values);
    if (uniqueValues.size === 1) {
        const value = values[0] ?? 0;
        return `n=${value} per variant`;
    }
    return `n per variant: ${orderedKeys.map(key => `${key.toUpperCase()}=${counts[key] ?? 0}`).join(', ')}`;
}
