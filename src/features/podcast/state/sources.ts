export type ArticleFields = { title: string; body: string; publishedDate: string }
export type ArticleSource = { id: string; kind: 'article' } & ArticleFields

export type CreationSource =
  | ArticleSource
  | { id: string; kind: 'file'; file: File }
  | { id: string; kind: 'link'; url: string }

export type SourceAction =
  | { type: 'add'; sources: CreationSource[] }
  | { type: 'remove'; id: string }
  | { type: 'update-article'; id: string; fields: Partial<ArticleFields> }
  | { type: 'move'; activeId: string; overId: string }

export function sourcesReducer(state: CreationSource[], action: SourceAction): CreationSource[] {
  switch (action.type) {
    case 'add': return [...state, ...action.sources]
    case 'remove': return state.filter((source) => source.id !== action.id)
    case 'update-article': return state.map((source) =>
      source.kind === 'article' && source.id === action.id ? { ...source, ...action.fields } : source)
    case 'move': {
      const from = state.findIndex((source) => source.id === action.activeId)
      const to = state.findIndex((source) => source.id === action.overId)
      if (from < 0 || to < 0 || from === to) return state
      const next = [...state]
      const [source] = next.splice(from, 1)
      next.splice(to, 0, source)
      return next
    }
  }
}

export function normalizeArticleUrl(value: string): string | null {
  try {
    const url = new URL(value.trim())
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

export function fileFormat(file: File): string {
  const extension = file.name.includes('.') ? file.name.split('.').pop() : ''
  return extension?.toUpperCase() || file.type || '파일'
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let size = bytes / 1024
  let index = 0
  while (size >= 1024 && index < units.length - 1) { size /= 1024; index++ }
  return `${Number(size.toFixed(1))} ${units[index]}`
}
