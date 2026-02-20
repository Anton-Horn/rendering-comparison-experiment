/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath: "/rsc",
  assetPrefix: "/rsc",
  trailingSlash: true,
  output: "standalone",
  images: {
    unoptimized: true,
  },
  env: {
    API_URL: process.env.API_URL || "http://localhost:3001",
  },
};

// Bundle analyzer is optional - only use if installed and ANALYZE=true
let config = nextConfig;
if (process.env.ANALYZE === 'true') {
  try {
    const withBundleAnalyzer = require('@next/bundle-analyzer')({ enabled: true });
    config = withBundleAnalyzer(nextConfig);
  } catch (e) {
    console.warn('Bundle analyzer not installed, skipping');
  }
}

module.exports = config;
