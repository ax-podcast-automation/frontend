import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { CreationSource } from '../state/sources'
import { generationService } from '../services/generationService'
import type { GenerationInput } from '../types/generation.types'
import { useCreation } from './useCreation'

export function useGeneration(sources: CreationSource[], resumeOnly = false) {
  const { broadcastDate } = useCreation()
  const inputs = useMemo<GenerationInput[]>(() => sources.map((source) => {
    switch (source.kind) {
      case 'file':
        return { id: source.id, kind: source.kind, name: source.file.name, size: source.file.size, type: source.file.type, lastModified: source.file.lastModified }
      case 'link':
        return { id: source.id, kind: source.kind, name: source.url }
      case 'article':
        return { id: source.id, kind: source.kind, name: source.title, body: source.body, publishedDate: source.publishedDate, broadcastDate }
    }
  }), [sources, broadcastDate])
  const job = useSyncExternalStore(generationService.subscribe, generationService.getSnapshot)
  useEffect(() => { generationService.start(inputs, resumeOnly) }, [inputs, resumeOnly])
  return { job: job?.fingerprint === JSON.stringify(inputs) ? job : null, retry: generationService.retry }
}
