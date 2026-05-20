import type { NextConfig } from 'next'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const withPWA = require('next-pwa')({
  dest: 'public',
  // Disabled in dev — SW would cache stale assets during development
  disable: process.env.NODE_ENV === 'development',
  register: true,
  skipWaiting: true,
})

const nextConfig: NextConfig = {
  // Turbopack is the default dev server in Next.js 16.
  // next-pwa registers a webpack plugin (only used in prod builds) which
  // triggers a conflict warning — this empty config silences it.
  turbopack: {},
}

export default withPWA(nextConfig)
