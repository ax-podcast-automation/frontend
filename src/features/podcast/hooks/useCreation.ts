import { createContext, useContext } from 'react'
import type { ArticleFields, CreationSource } from '../state/sources'

type CreationContextValue = {
  sources: CreationSource[]
  draftReady: boolean
  broadcastDate: string
  setBroadcastDate: (date: string) => void
  addArticles: (count: number) => void
  updateArticle: (id: string, fields: Partial<ArticleFields>) => void
  removeSource: (id: string) => void
  moveSource: (activeId: string, overId: string) => void
}
export const CreationContext = createContext<CreationContextValue | null>(null)


export function useCreation() {
  const context = useContext(CreationContext)
  if (!context) throw new Error('useCreation requires CreationProvider')
  return context
}
