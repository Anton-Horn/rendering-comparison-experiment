/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath: "/isr",
  assetPrefix: "/isr",
  trailingSlash: true,
  output: "standalone",
  images: {
    unoptimized: true,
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
