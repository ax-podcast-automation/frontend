import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sourcesReducer, normalizeArticleUrl, fileFormat, formatFileSize } from '../src/features/podcast/state/sources.ts'

test('multiple files retain their actual File objects alongside links', () => {
  const pdf = new File(['article'], 'news.pdf', { type: 'application/pdf' })
  const custom = new File(['other'], 'notes.custom')
  const files = [{ id: '1', kind: 'file', file: pdf }, { id: '2', kind: 'file', file: custom }]
  const original = sourcesReducer([], { type: 'add', sources: files })
  const combined = sourcesReducer(original, { type: 'add', sources: [{ id: '3', kind: 'link', url: 'https://example.com/article' }] })
  assert.equal(combined[0].file, pdf)
  assert.equal(combined[1].file, custom)
  assert.equal(original.length, 2)
  const remaining = sourcesReducer(combined, { type: 'remove', id: '2' })
  assert.deepEqual(remaining.map(({ id }) => id), ['1', '3'])
  assert.equal(remaining[0].file, pdf)
  assert.equal(combined.length, 3)
})

test('article URLs accept HTTP and HTTPS and reject invalid or executable input', () => {
  assert.equal(normalizeArticleUrl(' https://example.com/article?q=1 '), 'https://example.com/article?q=1')
  assert.equal(normalizeArticleUrl('http://example.com'), 'http://example.com/')
  for (const url of ['', 'article', 'https://', 'javascript:alert(1)', 'file:///tmp/article', 'data:text/plain,article']) {
    assert.equal(normalizeArticleUrl(url), null)
  }
})

test('file metadata handles arbitrary formats and zero-byte files', () => {
  assert.equal(fileFormat(new File([], 'document.PDF')), 'PDF')
  assert.equal(fileFormat(new File([], 'README')), '파일')
  assert.equal(fileFormat(new File([], 'record', { type: 'text/plain' })), 'text/plain')
  assert.equal(formatFileSize(0), '0 B')
  assert.equal(formatFileSize(1024), '1 KB')
  assert.equal(formatFileSize(1258291), '1.2 MB')
})

test('reordering preserves File identity, stable IDs, and subsequent deletions', () => {
  const file = new File(['article'], 'news.pdf')
  const original = [
    { id: 'a', kind: 'file', file },
    { id: 'b', kind: 'link', url: 'https://example.com/b' },
    { id: 'c', kind: 'link', url: 'https://example.com/c' },
  ]
  const moved = sourcesReducer(original, { type: 'move', activeId: 'a', overId: 'c' })
  assert.deepEqual(moved.map(({ id }) => id), ['b', 'c', 'a'])
  assert.equal(moved[2].file, file)
  assert.deepEqual(original.map(({ id }) => id), ['a', 'b', 'c'])
  const back = sourcesReducer(moved, { type: 'move', activeId: 'a', overId: 'b' })
  assert.deepEqual(back.map(({ id }) => id), ['a', 'b', 'c'])
  const removed = sourcesReducer(moved, { type: 'remove', id: 'b' })
  assert.deepEqual(removed.map(({ id }) => id), ['c', 'a'])
  assert.equal(sourcesReducer(removed, { type: 'move', activeId: 'a', overId: 'b' }), removed)
  assert.equal(sourcesReducer(removed, { type: 'move', activeId: 'a', overId: 'a' }), removed)
  assert.deepEqual(sourcesReducer([], { type: 'move', activeId: 'a', overId: 'b' }), [])
})
