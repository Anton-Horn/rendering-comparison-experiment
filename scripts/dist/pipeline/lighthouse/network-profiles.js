// @ts-ignore - Lighthouse constants may not have perfect types
import { throttling } from 'lighthouse/core/config/constants.js';
export const THROTTLING_PROFILES = {
    desktop: {
        name: 'Desktop Dense 4G',
        rttMs: throttling.desktopDense4G.rttMs,
        throughputKbps: throttling.desktopDense4G.throughputKbps,
        requestLatencyMs: throttling.desktopDense4G.requestLatencyMs,
        downloadThroughputKbps: throttling.desktopDense4G.downloadThroughputKbps,
        uploadThroughputKbps: throttling.desktopDense4G.uploadThroughputKbps,
        cpuSlowdownMultiplier: throttling.desktopDense4G.cpuSlowdownMultiplier
    },
    'mobile-4g': {
        name: 'Mobile Slow 4G',
        rttMs: throttling.mobileSlow4G.rttMs,
        throughputKbps: throttling.mobileSlow4G.throughputKbps,
        requestLatencyMs: throttling.mobileSlow4G.requestLatencyMs,
        downloadThroughputKbps: throttling.mobileSlow4G.downloadThroughputKbps,
        uploadThroughputKbps: throttling.mobileSlow4G.uploadThroughputKbps,
        cpuSlowdownMultiplier: throttling.mobileSlow4G.cpuSlowdownMultiplier
    },
    'mobile-3g': {
        name: 'Mobile Regular 3G',
        rttMs: throttling.mobileRegular3G.rttMs,
        throughputKbps: throttling.mobileRegular3G.throughputKbps,
        requestLatencyMs: throttling.mobileRegular3G.requestLatencyMs,
        downloadThroughputKbps: throttling.mobileRegular3G.downloadThroughputKbps,
        uploadThroughputKbps: throttling.mobileRegular3G.uploadThroughputKbps,
        cpuSlowdownMultiplier: throttling.mobileRegular3G.cpuSlowdownMultiplier
    }
};
export const NETWORK_PROFILES = ['desktop', 'mobile-4g', 'mobile-3g'];
const PROFILE_ALIASES = {
    desktop: 'desktop',
    'mobile-4g': 'mobile-4g',
    'mobile-3g': 'mobile-3g'
};
function normalizeProfile(value) {
    const key = value.trim().toLowerCase();
    return PROFILE_ALIASES[key] ?? null;
}
export function resolveNetworkProfiles(raw = process.env.NETWORKS) {
    if (!raw) {
        return [...NETWORK_PROFILES];
    }
    const requested = raw
        .split(',')
        .map(value => value.trim())
        .filter(Boolean)
        .map(value => normalizeProfile(value));
    const invalid = requested.filter(value => value === null);
    if (invalid.length > 0) {
        const invalidValues = raw
            .split(',')
            .map(value => value.trim())
            .filter(Boolean)
            .filter(value => !normalizeProfile(value));
        throw new Error(`Invalid NETWORKS value(s): ${invalidValues.join(', ')}. Valid values: ${NETWORK_PROFILES.join(', ')}`);
    }
    const unique = Array.from(new Set(requested.filter(Boolean)));
    if (unique.length === 0) {
        return [...NETWORK_PROFILES];
    }
    return unique;
}
export function resolvePrimaryNetwork(raw, available) {
    const fallback = available[0] ?? 'desktop';
    if (!raw) {
        return fallback;
    }
    const normalized = normalizeProfile(raw);
    if (!normalized) {
        console.warn(`Unknown PRIMARY_NETWORK "${raw}", defaulting to ${fallback}.`);
        return fallback;
    }
    if (!available.includes(normalized)) {
        console.warn(`PRIMARY_NETWORK "${normalized}" not in NETWORKS filter, defaulting to ${fallback}.`);
        return fallback;
    }
    return normalized;
}
export function getNetworkLabel(profile) {
    return THROTTLING_PROFILES[profile]?.name ?? profile;
}
