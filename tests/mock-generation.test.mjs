import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMockGenerationService, MOCK_JOB_STORAGE_KEY, restoreMockJob } from '../src/features/podcast/services/mockGenerationService.ts'

const inputs = [{ id: 'a', kind: 'file', name: 'news.pdf', size: 42 }, { id: 'b', kind: 'link', name: 'https://example.com' }]
function harness(failStep = null) {
  let time = 0
  let counter = 0
  const timers = new Map()
  const data = new Map()
  const options = {
    failStep, stepDurationMs: 100, now: () => time,
    storage: { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) },
    schedule: (callback, delay) => { const id = ++counter; timers.set(id, { callback, at: time + delay }); return id },
    cancel: (id) => timers.delete(id),
  }
  return { options, timers, data, advance: (ms) => {
    time += ms
    for (const [id, timer] of [...timers]) if (timer.at <= time) { timers.delete(id); timer.callback() }
  } }
}
const statuses = (service) => service.getSnapshot().steps.map(({ status }) => status)

test('normal generation is sequential, idempotent, and preserves input order', () => {
  const h = harness()
  const service = createMockGenerationService(h.options)
  const dispose = service.subscribe(() => {})
  service.start([])
  assert.equal(service.getSnapshot(), null)
  service.start(inputs)
  const id = service.getSnapshot().id
  service.start(inputs)
  assert.equal(service.getSnapshot().id, id)
  assert.equal(h.timers.size, 1)
  assert.deepEqual(statuses(service), ['processing', 'pending', 'pending'])
  h.advance(100)
  assert.deepEqual(statuses(service), ['completed', 'processing', 'pending'])
  h.advance(100)
  assert.deepEqual(statuses(service), ['completed', 'completed', 'processing'])
  h.advance(100)
  assert.deepEqual(statuses(service), ['completed', 'completed', 'completed'])
  assert.deepEqual(service.getSnapshot().inputs, inputs)
  assert.equal(h.timers.size, 0)
  dispose()
})

for (const failStep of ['analysis', 'script', 'voice']) {
  test(`failure and retry at ${failStep} retain earlier completed stages`, () => {
    const h = harness(failStep)
    const service = createMockGenerationService(h.options)
    const dispose = service.subscribe(() => {})
    service.start(inputs)
    h.advance(500)
    const index = ['analysis', 'script', 'voice'].indexOf(failStep)
    assert.equal(service.getSnapshot().steps[index].status, 'failed')
    assert.ok(service.getSnapshot().steps[index].error)
    assert.ok(service.getSnapshot().steps.slice(0, index).every((step) => step.status === 'completed'))
    assert.equal(h.timers.size, 0)
    service.retry()
    service.retry()
    assert.equal(h.timers.size, 1)
    assert.equal(service.getSnapshot().steps[index].attempts, 1)
    h.advance(500)
    assert.ok(service.getSnapshot().steps.every((step) => step.status === 'completed'))
    dispose()
  })
}

test('unmount clears timers and remount/reload resumes rather than creating a new job', () => {
  const h = harness()
  const service = createMockGenerationService(h.options)
  const dispose = service.subscribe(() => {})
  service.start(inputs)
  const id = service.getSnapshot().id
  h.advance(100)
  dispose()
  assert.equal(h.timers.size, 0)
  h.advance(125)
  const restored = createMockGenerationService(h.options)
  const detach = restored.subscribe(() => {})
  restored.start(inputs)
  assert.equal(restored.getSnapshot().id, id)
  assert.deepEqual(statuses(restored), ['completed', 'completed', 'processing'])
  h.advance(75)
  assert.deepEqual(statuses(restored), ['completed', 'completed', 'completed'])
  detach()
  const completed = createMockGenerationService(h.options)
  completed.start(inputs)
  assert.equal(completed.getSnapshot().id, id)
  assert.equal(h.timers.size, 0)
})

test('changed source order starts a fresh job; malformed persisted state is ignored', () => {
  const h = harness()
  const service = createMockGenerationService(h.options)
  service.start(inputs)
  const oldId = service.getSnapshot().id
  service.start([...inputs].reverse())
  assert.notEqual(service.getSnapshot().id, oldId)
  assert.deepEqual(service.getSnapshot().inputs.map(({ id }) => id), ['b', 'a'])
  assert.equal(restoreMockJob('{broken'), null)
  const job = JSON.parse(h.data.get(MOCK_JOB_STORAGE_KEY))
  job.steps[1].status = 'processing'
  assert.equal(restoreMockJob(JSON.stringify(job)), null)
})

test('leaving creation drops the mock job, its persisted inputs, and its timer', () => {
  const h = harness()
  const service = createMockGenerationService(h.options)
  const dispose = service.subscribe(() => {})
  service.start(inputs)
  assert.equal(h.timers.size, 1)
  service.reset()
  assert.equal(service.getSnapshot(), null)
  assert.equal(h.timers.size, 0)
  assert.equal(restoreMockJob(h.data.get(MOCK_JOB_STORAGE_KEY)), null)
  service.start(inputs, true)
  assert.equal(service.getSnapshot(), null)
  dispose()
})
