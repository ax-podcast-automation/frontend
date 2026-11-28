import assert from 'node:assert/strict'
import test from 'node:test'
import { createApiGenerationService } from '../src/features/podcast/services/apiGenerationService.ts'

const runId = '550e8400-e29b-41d4-a716-446655440002'
const path = '/api/podcasts/' + runId
const sessionPath = '/api/podcasts/session/'
const csrfToken = 'test-csrf-token'
const articles = [
  { id: 'second', kind: 'article', name: '두 번째 기사', body: '본문', publishedDate: '2026-11-20', broadcastDate: '2026-11-27' },
  { id: 'first', kind: 'article', name: '첫 번째 기사', body: '본문', publishedDate: '2026-11-19', broadcastDate: '2026-11-27' },
]
const succeeded = {
  run_id: runId, status: 'succeeded', current_step: 'audio',
  download_url: path + '/download/', script_download_url: path + '/script/',
  transcript_url: path + '/transcript/', expires_at: '2026-11-27T12:31:00Z',
}

function waitFor(service, check) {
  return new Promise((resolve, reject) => {
    const deadline = setTimeout(() => {
      stop()
      reject(new Error('Timed out waiting for the generation state'))
    }, 2000)
    const stop = service.subscribe(() => {
      const job = service.getSnapshot()
      if (check(job)) {
        clearTimeout(deadline)
        stop()
        resolve(job)
      }
    })
  })
}

test('queued generation submits ordered articles once and restores the same run for download', async () => {
  const saved = new Map()
  const storage = {
    setItem: (key, value) => saved.set(key, value),
    getItem: (key) => saved.get(key) ?? null,
    removeItem: (key) => saved.delete(key),
  }
  const posts = []
  let checks = 0
  let sessionRequests = 0
  const fetcher = async (url, init) => {
    if (url === sessionPath) {
      sessionRequests++
      assert.equal(init.credentials, 'include')
      return Response.json({ csrf_token: csrfToken })
    }
    if (init?.method === 'POST') {
      assert.equal(url, '/api/podcasts/')
      assert.equal(init.headers['X-CSRFToken'], csrfToken)
      assert.equal(init.credentials, 'include')
      posts.push(JSON.parse(init.body))
      return Response.json({ run_id: runId }, { status: 202 })
    }
    assert.equal(url, path + '/status/')
    const status = checks++ ? succeeded : { run_id: runId, status: 'running', current_step: 'script' }
    return Response.json(status)
  }
  const options = { storage, fetcher, pollInterval: 1 }
  const service = createApiGenerationService('/', options)
  const done = waitFor(service, (job) => job?.state === 'succeeded')
  service.start(articles)
  service.start(articles)
  const job = await done
  assert.deepEqual(job.audio, { url: path + '/download/', expiresAt: succeeded.expires_at })
  assert.deepEqual(job.script, { url: path + '/script/', expiresAt: succeeded.expires_at })
  assert.equal(job.transcriptUrl, path + '/transcript/')
  assert.deepEqual(posts[0], {
    broadcast_date: '2026-11-27',
    sources: [
      { title: '두 번째 기사', body_text: '본문', published_date: '2026-11-20', source_order: 1 },
      { title: '첫 번째 기사', body_text: '본문', published_date: '2026-11-19', source_order: 2 },
    ],
  })

  const restored = createApiGenerationService('/', options)
  restored.start([...articles].reverse(), true)
  assert.equal(restored.getSnapshot(), null)
  const reloaded = waitFor(restored, (job) => job?.state === 'succeeded')
  restored.start(articles, true)
  assert.equal((await reloaded).id, runId)
  assert.equal(posts.length, 1)
  assert.equal(sessionRequests, 1)
})

test('a temporary status failure retries the same run and never uses an unrelated download URL', async () => {
  let posts = 0
  let checks = 0
  const service = createApiGenerationService('/', {
    fetcher: async (url, init) => {
      if (url === sessionPath) return Response.json({ csrf_token: csrfToken })
      if (init?.method === 'POST') {
        posts++
        return Response.json({ run_id: runId }, { status: 202 })
      }
      if (!checks++) return new Response(null, { status: 503 })
      return Response.json({
        ...succeeded,
        download_url: '/api/podcasts/different-run/download/',
        script_download_url: 'https://example.com/script/',
        transcript_url: '/api/podcasts/different-run/transcript/',
      })
    },
  })
  const failed = waitFor(service, (job) => job?.state === 'failed')
  service.start(articles)
  await failed
  const retried = waitFor(service, (job) => job?.state === 'succeeded')
  service.retry()
  const job = await retried
  assert.equal(job.audio.url, null)
  assert.equal(job.script.url, null)
  assert.equal(job.transcriptUrl, null)
  assert.equal(posts, 1)
})

test('a pending server response cannot restore a run after leaving creation', async () => {
  let writes = 0
  let requests = 0
  let finishRequest
  const service = createApiGenerationService('/', {
    storage: { getItem: () => null, removeItem() {}, setItem: () => { writes++ } },
    fetcher: (url) => {
      if (url === sessionPath) return Promise.resolve(Response.json({ csrf_token: csrfToken }))
      requests++
      return new Promise((resolve) => { finishRequest = resolve })
    },
  })
  service.start(articles)
  assert.equal(service.getSnapshot().state, 'loading')
  await new Promise((resolve) => setImmediate(resolve))
  const previousWrites = writes
  service.reset()
  finishRequest(Response.json({ run_id: runId }, { status: 202 }))
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(service.getSnapshot(), null)
  assert.equal(writes, previousWrites)
  assert.equal(requests, 1)
})

test('leaving creation while the CSRF token loads prevents a generation request', async () => {
  let finishSessionRequest
  const requests = []
  const service = createApiGenerationService('/', {
    fetcher: (url) => {
      requests.push(url)
      return new Promise((resolve) => { finishSessionRequest = resolve })
    },
  })
  service.start(articles)
  service.reset()
  finishSessionRequest(Response.json({ csrf_token: csrfToken }))
  await new Promise((resolve) => setImmediate(resolve))

  assert.deepEqual(requests, [sessionPath])
  assert.equal(service.getSnapshot(), null)
})

test('a lost POST response is not submitted automatically again after a reload', async () => {
  let posts = 0
  const saved = new Map()
  const storage = { getItem: (key) => saved.get(key), setItem: (key, value) => saved.set(key, value) }
  const fetcher = async (url, init) => {
    if (url === sessionPath) return Response.json({ csrf_token: csrfToken })
    if (init.method === 'POST') {
      posts++
      throw new TypeError('A network failure')
    }
    assert.fail('Unexpected request')
  }

  const service = createApiGenerationService('/', { storage, fetcher })
  const failed = waitFor(service, (job) => job?.state === 'failed')
  service.start(articles)
  assert.match((await failed).steps[0].error, /인터넷 연결/)
  const reloaded = createApiGenerationService('/', { storage, fetcher })
  reloaded.start(articles)
  assert.equal(reloaded.getSnapshot().state, 'failed')
  assert.equal(posts, 1)
})

test('an explicit retry before Retry-After and a page reload do not replay the POST', async () => {
  let posts = 0
  const saved = new Map()
  const storage = { getItem: (key) => saved.get(key), setItem: (key, value) => saved.set(key, value) }
  const fetcher = async (url) => {
    if (url === sessionPath) return Response.json({ csrf_token: csrfToken })
    posts++
    return new Response('private failure text', { status: 429, headers: { 'Retry-After': '60' } })
  }

  const service = createApiGenerationService('/', { storage, fetcher })
  const failed = waitFor(service, (job) => job?.state === 'failed')
  service.start(articles)
  const job = await failed
  assert.ok(job.retryAt > Date.now())
  assert.match(job.steps[0].error, /요청 한도/)
  assert.doesNotMatch(job.steps[0].error, /private/)
  service.retry()
  const reloaded = createApiGenerationService('/', { storage, fetcher })
  reloaded.start(articles)
  reloaded.retry()
  assert.equal(posts, 1)
  assert.equal(reloaded.getSnapshot().retryAt, job.retryAt)
})

test('server-provided diagnostics are not rendered on a failed job', async () => {
  const service = createApiGenerationService('/', {
    fetcher: async (url, init) => {
      assert.equal(init.credentials, 'include')
      if (url === sessionPath) return Response.json({ csrf_token: csrfToken })
      if (init.method === 'POST') return Response.json({ run_id: runId }, { status: 202 })
      return Response.json({ run_id: runId, status: 'failed', current_step: 'audio', error_message: 'private diagnostics' })
    },
  })
  const failed = waitFor(service, (job) => job?.state === 'failed')
  service.start(articles)
  assert.doesNotMatch((await failed).steps[2].error, /private diagnostics/)
})
