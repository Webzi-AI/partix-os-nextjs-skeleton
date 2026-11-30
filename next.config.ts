import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  experimental: {
    // `unauthorized()` (401) and `forbidden()` (403) in lib/viewer.ts.
    authInterrupts: true,
  },
  poweredByHeader: false,
}

export default nextConfig
