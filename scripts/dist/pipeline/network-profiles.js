export const THROTTLING_PROFILES = {
    desktop: {
        name: 'Desktop Fast 4G',
        rttMs: 20,
        throughputKbps: 10000,
        requestLatencyMs: 0,
        downloadThroughputKbps: 10000,
        uploadThroughputKbps: 5000,
        cpuSlowdownMultiplier: 1
    },
    'mobile-4g': {
        name: 'Mobile 4G',
        rttMs: 40,
        throughputKbps: 4000,
        requestLatencyMs: 0,
        downloadThroughputKbps: 4000,
        uploadThroughputKbps: 1000,
        cpuSlowdownMultiplier: 1
    },
    'mobile-3g': {
        name: 'Mobile 3G',
        rttMs: 100,
        throughputKbps: 1600,
        requestLatencyMs: 0,
        downloadThroughputKbps: 1600,
        uploadThroughputKbps: 750,
        cpuSlowdownMultiplier: 2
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
