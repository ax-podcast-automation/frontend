import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { sourcesReducer } from './sources'
import { CreationContext } from '../hooks/useCreation'
import { loadDraft, saveDraft } from './draftStorage'

export function CreationProvider({ children }: { children: ReactNode }) {
  const [sources, dispatch] = useReducer(sourcesReducer, [])
  const [draftReady, setDraftReady] = useState(false)
  const [broadcastDate, setBroadcastDate] = useState('')
  const edited = useRef(false)
  useEffect(() => {
    let active = true
    loadDraft().then((saved) => {
      if (active && !edited.current) {
        dispatch({ type: 'add', sources: saved.sources })
        setBroadcastDate(saved.broadcastDate)
      }
    }).catch(() => { /* Keep the in-memory draft if storage is unavailable. */ }).finally(() => {
      if (active) setDraftReady(true)
    })
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (draftReady) void saveDraft({ sources, broadcastDate }).catch(() => { /* In-memory fallback. */ })
  }, [draftReady, sources, broadcastDate])
  return (
    <CreationContext.Provider value={{
      sources, draftReady, broadcastDate,
      setBroadcastDate: (date) => { edited.current = true; setBroadcastDate(date) },
      addArticles: (count) => {
        edited.current = true
        dispatch({
          type: 'add',
          sources: Array.from({ length: count }, () => ({
            id: crypto.randomUUID(), kind: 'article', title: '', body: '', publishedDate: '',
          })),
        })
      },
      updateArticle: (id, fields) => { edited.current = true; dispatch({ type: 'update-article', id, fields }) },
      removeSource: (id) => { edited.current = true; dispatch({ type: 'remove', id }) },
      moveSource: (activeId, overId) => { edited.current = true; dispatch({ type: 'move', activeId, overId }) },
    }}>
      {children}
    </CreationContext.Provider>
  )
}
