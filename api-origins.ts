export function resolvePodcastApiBase(value: string | undefined, development: boolean): string | null {
  if (!development) return '/'
  const base = value?.trim()
  if (!base) return null
  return base === '/' ? '/' : httpOrigin(base)
}

export function httpOrigin(value: string, httpsOnly = false): string {
  const url = new URL(value)
  const allowed = url.protocol === 'https:' || (!httpsOnly && url.protocol === 'http:')
  if (!allowed || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('An HTTP origin without credentials, a path, or query parameters is required.')
  }
  return url.origin
}
