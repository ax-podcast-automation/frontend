import type { CreationSource } from './sources'

type CreationDraft = { sources: CreationSource[]; broadcastDate: string }

const tabKey = 'podcast.creation-draft'
let draftId: string | null | undefined
let pendingWrite = Promise.resolve()

function readDraftId() {
  if (draftId === undefined) {
    try { draftId = sessionStorage.getItem(tabKey) } catch { draftId = null }
  }
  return draftId
}

function getDraftId() {
  const existing = readDraftId()
  if (existing) return existing

  draftId = crypto.randomUUID()
  try { sessionStorage.setItem(tabKey, draftId) } catch { /* In-memory fallback. */ }
  return draftId
}

function openDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('podcast-creation-draft', 2)
    request.onupgradeneeded = (event) => {
      if (event.oldVersion === 0) request.result.createObjectStore('drafts')
      else request.transaction?.objectStore('drafts').delete('current')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function loadDraft(): Promise<CreationDraft> {
  const id = readDraftId()
  if (!id) return { sources: [], broadcastDate: '' }

  await pendingWrite
  const db = await openDraftDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('drafts').objectStore('drafts').get(id)
      request.onsuccess = () => {
        const value = request.result as Partial<CreationDraft> | CreationSource[] | undefined
        const savedSources = Array.isArray(value) ? value : value?.sources
        const sources = Array.isArray(savedSources) ? savedSources.filter((source) =>
          source && typeof source.id === 'string' &&
          ((source.kind === 'file' && source.file instanceof File) ||
          (source.kind === 'link' && typeof source.url === 'string') ||
          (source.kind === 'article' && typeof source.title === 'string' &&
            typeof source.body === 'string' && typeof source.publishedDate === 'string'))) : []
        const date = !Array.isArray(value) ? value?.broadcastDate : undefined
        resolve({ sources, broadcastDate: typeof date === 'string' ? date : '' })
      }
      request.onerror = () => reject(request.error)
    })
  } finally { db.close() }
}

function writeDraft(update: (store: IDBObjectStore) => void) {
  // Keep the home reset after earlier saves and before the next draft read.
  const write = pendingWrite.then(async () => {
    const db = await openDraftDatabase()
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('drafts', 'readwrite')
        update(transaction.objectStore('drafts'))
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
      })
    } finally { db.close() }
  })
  pendingWrite = write.catch(() => { /* Allow future reads and writes after a failed transaction. */ })
  return write
}

export function saveDraft(draft: CreationDraft) {
  const id = getDraftId()
  return writeDraft((store) => store.put(draft, id))
}

export async function clearDraft(): Promise<void> {
  const id = readDraftId()
  if (!id) return

  // Switch keys immediately so the old draft stays inaccessible even if deleting it fails.
  draftId = null
  try { sessionStorage.removeItem(tabKey) } catch { /* Storage may be unavailable. */ }
  await writeDraft((store) => store.delete(id))
}
