import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clearDraft, loadDraft, saveDraft } from '../src/features/podcast/state/draftStorage.ts'

test('leaving creation removes the saved draft even when a write is still queued', async (t) => {
  const session = new Map()
  const drafts = new Map()
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const originalDatabase = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB')

  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: (key) => session.get(key) ?? null,
    setItem: (key, value) => session.set(key, value),
    removeItem: (key) => session.delete(key),
  } })
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: {
    open() {
      const request = {
        result: {
          close() {},
          transaction() {
            const transaction = {
              objectStore() {
                return {
                  get(key) {
                    const query = { result: drafts.get(key) }
                    queueMicrotask(() => query.onsuccess())
                    return query
                  },
                  put: (draft, key) => { drafts.set(key, draft) },
                  delete: (key) => { drafts.delete(key) },
                }
              },
            }
            queueMicrotask(() => transaction.oncomplete?.())
            return transaction
          },
        },
      }
      queueMicrotask(() => request.onsuccess())
      return request
    },
  } })
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'sessionStorage', originalStorage)
    else delete globalThis.sessionStorage
    if (originalDatabase) Object.defineProperty(globalThis, 'indexedDB', originalDatabase)
    else delete globalThis.indexedDB
  })

  const draft = {
    sources: [{ id: 'old', kind: 'article', title: '기사', body: '이전 본문', publishedDate: '2026-11-24' }],
    broadcastDate: '2026-11-25',
  }
  await saveDraft(draft)
  const reloaded = await import('../src/features/podcast/state/draftStorage.ts?reload')
  assert.deepEqual(await reloaded.loadDraft(), draft)
  const pendingSave = saveDraft({ ...draft, broadcastDate: '2026-11-26' })
  const leaving = clearDraft()
  assert.deepEqual(await loadDraft(), { sources: [], broadcastDate: '' })

  const newDraft = { sources: [], broadcastDate: '2026-11-27' }
  await Promise.all([pendingSave, leaving, saveDraft(newDraft)])
  assert.deepEqual(await loadDraft(), newDraft)
  assert.deepEqual([...drafts.values()], [newDraft])
})
