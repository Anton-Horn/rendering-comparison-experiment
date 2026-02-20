export interface Variant {
  name: 'rsc' | 'ssr' | 'isr' | 'csr';
  path: string;
  port: number;
}

export type NetworkProfile = 'desktop' | 'mobile-4g' | 'mobile-3g';

export interface Metrics {
  ttfb: number;
  fcp: number;
  lcp: number;
  tti: number;
  tbt: number;
  cls: number;
  speedIndex: number;
  performanceScore: number;
  seoScore: number;
}

export interface MeasurementResult {
  variant: string;
  run: number;
  networkProfile: NetworkProfile;
  timestamp: string;
  url: string;
  isRemote?: boolean;
  metrics: Metrics;
}

export interface Config {
  serverUrl: string;
  variants: Variant[];
  runs: number;
  warmupRuns: number;
  networkProfiles: NetworkProfile[];
  primaryNetwork: NetworkProfile;
  isRemote?: boolean;
  lighthouse: {
    extends: string;
    settings: Record<string, unknown>;
  };
  paths: {
    lighthouse: {
      raw: string;
      processed: string;
      charts: string;
    };
  };
}
