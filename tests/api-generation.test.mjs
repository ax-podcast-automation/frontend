import assert from 'node:assert/strict'
import test from 'node:test'
import { createApiGenerationService } from '../src/features/podcast/services/apiGenerationService.ts'

const runId = '550e8400-e29b-41d4-a716-446655440002'
const path = '/api/podcasts/' + runId
const articles = [
  { id: 'second', kind: 'article', name: '두 번째 기사', body: '본문', publishedDate: '2026-11-20', broadcastDate: '2026-11-27' },
  { id: 'first', kind: 'article', name: '첫 번째 기사', body: '본문', publishedDate: '2026-11-19', broadcastDate: '2026-11-27' },
]
const succeeded = {
  run_id: runId, status: 'succeeded', current_step: 'audio',
  download_url: path + '/download/', expires_at: '2026-11-27T12:31:00Z',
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
  const fetcher = async (url, init) => {
    if (init?.method === 'POST') {
      assert.equal(url, '/api/podcasts/')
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
  assert.deepEqual((await done).audio, { url: path + '/download/', expiresAt: succeeded.expires_at })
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
})

test('a temporary status failure retries the same run and never uses an unrelated download URL', async () => {
  let posts = 0
  let checks = 0
  const service = createApiGenerationService('/', {
    fetcher: async (_, init) => {
      if (init?.method === 'POST') {
        posts++
        return Response.json({ run_id: runId }, { status: 202 })
      }
      if (!checks++) return new Response(null, { status: 503 })
      return Response.json({ ...succeeded, download_url: '/api/podcasts/different-run/download/' })
    },
  })
  const failed = waitFor(service, (job) => job?.state === 'failed')
  service.start(articles)
  await failed
  const retried = waitFor(service, (job) => job?.state === 'succeeded')
  service.retry()
  assert.equal((await retried).audio.url, null)
  assert.equal(posts, 1)
})

test('a pending server response cannot restore a run after leaving creation', async () => {
  let writes = 0
  let requests = 0
  let finishRequest
  const service = createApiGenerationService('/', {
    storage: { getItem: () => null, removeItem() {}, setItem: () => { writes++ } },
    fetcher: () => {
      requests++
      return new Promise((resolve) => { finishRequest = resolve })
    },
  })
  service.start(articles)
  assert.equal(service.getSnapshot().state, 'loading')
  service.reset()
  finishRequest(Response.json({ run_id: runId }, { status: 202 }))
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(service.getSnapshot(), null)
  assert.equal(writes, 0)
  assert.equal(requests, 1)
})
