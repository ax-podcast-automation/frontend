import { httpOrigin } from './api-origins.ts'

const origin = process.env.PODCAST_BACKEND_ORIGIN?.trim()
if (!origin) throw new Error('Set PODCAST_BACKEND_ORIGIN in the selected Vercel environment.')
const backend = httpOrigin(origin, true)
const hostname = new URL(backend).hostname
if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.startsWith('127.') ||
    hostname === '[::1]' || hostname === '0.0.0.0') {
  throw new Error('PODCAST_BACKEND_ORIGIN must be reachable from Vercel over HTTPS.')
}

export const config = {
  framework: 'vite',
  rewrites: [
    { source: '/api/:path*', destination: backend + '/api/:path*' },
    { source: '/:path((?!api(?:/|$)|assets(?:/|$)).*)', destination: '/index.html' },
  ],
  headers: [{
    source: '/api/:path*',
    headers: [
      { key: 'x-vercel-enable-rewrite-caching', value: '0' },
      { key: 'Cache-Control', value: 'private, no-store' },
      { key: 'CDN-Cache-Control', value: 'no-store' },
    ],
  }],
}
