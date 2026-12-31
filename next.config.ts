import { thumbnailPattern } from './lib/thumbnail'
import type { NextConfig } from 'next'
const config: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
  // Keep the canonical and social preview together in the initial HTML head.
  htmlLimitedBots: /.*/,
  devIndicators: false,
  experimental: { cpus: 2 },
  images: { minimumCacheTTL: 86400, remotePatterns: thumbnailPattern ? [thumbnailPattern] : [] },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: Object.entries({
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
          'Strict-Transport-Security': 'max-age=31536000',
        }).map(([key, value]) => ({ key, value })),
      },
    ]
  },
}
export default config
