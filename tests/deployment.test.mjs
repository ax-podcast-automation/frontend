import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { resolvePodcastApiBase, httpOrigin } from '../api-origins.ts'
import { PodcastRequestError, responseError, resultUrl, retryDeadline } from '../src/features/podcast/services/podcastRequests.ts'

test('production uses the current origin and development preserves proxy, direct and mock modes', () => {
  assert.equal(resolvePodcastApiBase(undefined, false), '/')
  assert.equal(resolvePodcastApiBase('http://127.0.0.1:8000', false), '/')
  assert.equal(resolvePodcastApiBase(' / ', true), '/')
  assert.equal(resolvePodcastApiBase(undefined, true), null)
  assert.equal(resolvePodcastApiBase('http://127.0.0.1:8000/', true), 'http://127.0.0.1:8000')
  assert.throws(() => httpOrigin('https://user:token@example.invalid'))
})

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))

test('the static Vercel API rewrite preserves paths and is restricted to the production hostname', () => {
  const api = config.rewrites.find((entry) => entry.source.startsWith('/api/'))
  assert.equal(api.source, '/api/:path(.*)?')
  assert.equal(api.destination, 'https://ax-podcast.duckdns.org/api/:path')
  assert.deepEqual(api.has.map(({ type }) => type), ['host'])

  const pattern = new RegExp(api.has[0].value)
  assert.ok(pattern.test('ax-podcast-fe.vercel.app'))
  for (const host of [
    'ax-podcast-fe-git-fix-vercel-config.vercel.app', 'ax-podcast-fe-another-deployment.vercel.app',
    'ax-podcast-fe.vercel.app.example.invalid', 'ax-podcast-fe.vercelXapp', 'xax-podcast-fe.vercel.app',
  ]) {
    assert.ok(!pattern.test(host), host)
  }
})

test('the Vercel SPA fallback excludes API and static asset paths on all hosts', () => {
  const fallback = config.rewrites.find((entry) => entry.destination === '/index.html')
  const pattern = new RegExp('^/' + fallback.source.slice('/:path('.length, -1) + '$')
  assert.equal(fallback.has, undefined)
  for (const path of ['/', '/podcasts/new', '/podcasts/new/result']) {
    assert.ok(pattern.test(path), path)
  }
  for (const path of ['/api', '/api/', '/api/podcasts/session/', '/assets', '/assets/index.js']) {
    assert.ok(!pattern.test(path), path)
  }
})

test('Vercel disables external rewrite and downstream caching for API requests', () => {
  const apiHeaders = config.headers.find((entry) => entry.source === '/api/:path(.*)?')
  assert.deepEqual(Object.fromEntries(apiHeaders.headers.map(({ key, value }) => [key, value])), {
    'x-vercel-enable-rewrite-caching': '0',
    'Cache-Control': 'private, no-store',
    'CDN-Cache-Control': 'no-store',
  })
})

test('retry deadlines handle delta seconds, HTTP dates and invalid values', () => {
  const now = Date.parse('2026-11-28T08:00:00Z')
  assert.equal(retryDeadline('15', now), now + 15_000)
  assert.equal(retryDeadline('Sat, 28 Nov 2026 08:00:30 GMT', now), now + 30_000)
  assert.equal(retryDeadline('-3', now), undefined)
  assert.equal(retryDeadline('missing', now), undefined)
})

test('API errors are classified without displaying response bodies', () => {
  for (const [status, message] of [
    [400, /입력값/], [403, /세션/], [404, /음성 파일/], [410, /만료/],
    [413, /너무 깁니다/], [429, /한도/], [500, /서버 오류/],
    [502, /일시적/], [503, /일시적/], [504, /지연/],
  ]) {
    const error = new PodcastRequestError(new Response('sensitive diagnostics', { status }), 'audio')
    assert.match(error.message, message)
    assert.doesNotMatch(error.message, /sensitive/)
  }
  assert.match(responseError(new TypeError('secret host'), ''), /인터넷 연결/)
  assert.equal(responseError(new Error('secret host'), 'fallback'), 'fallback')
})

test('only the current run paths are usable as media or download URLs', () => {
  const path = '/api/podcasts/550e8400-e29b-41d4-a716-446655440002'
  for (const endpoint of ['download', 'script', 'transcript']) {
    const url = `${path}/${endpoint}/`
    assert.equal(resultUrl('', path, endpoint, url), url)
    assert.equal(resultUrl('', path, endpoint, 'https://backend.invalid' + url), null)
    assert.equal(resultUrl('', path, endpoint, url + '?private=value'), null)
  }
})

test('download validation checks headers with an authenticated HEAD and never reads a body', async () => {
  const { checkArtifact } = await import('../src/features/podcast/services/podcastRequests.ts')
  const signal = new AbortController().signal
  const url = '/api/podcasts/test/download/'
  await checkArtifact(url, 'audio', signal, async (request, options) => {
    assert.equal(request, url)
    assert.equal(options.method, 'HEAD')
    assert.equal(options.credentials, 'include')
    assert.equal(options.cache, 'no-store')
    return new Response(null, { headers: { 'Content-Type': 'audio/mpeg' } })
  })
  await assert.rejects(
    checkArtifact(url, 'audio', signal, async () => new Response(null, { status: 410 })),
    { status: 410, message: '결과 이용 기간이 만료되었습니다.' },
  )
})
