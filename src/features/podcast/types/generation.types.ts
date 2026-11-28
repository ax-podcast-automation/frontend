export type GenerationStatus = 'pending' | 'processing' | 'completed' | 'failed'
export type GenerationStepId = 'analysis' | 'script' | 'voice'
export const generationStepIds: GenerationStepId[] = ['analysis', 'script', 'voice']
export const generationStepLabels: Record<GenerationStepId, string> = {
  analysis: '자료 분석', script: '방송 대본 작성', voice: '음성 생성',
}
export type GenerationStep = {
  id: GenerationStepId
  status: GenerationStatus
  attempts: number
  error?: string
}
export type GenerationInput = {
  id: string
  kind: 'file' | 'link' | 'article'
  name: string
  size?: number
  type?: string
  lastModified?: number
  body?: string
  publishedDate?: string
  broadcastDate?: string
}
type GenerationJobBase = {
  id: string
  fingerprint: string
  inputs: GenerationInput[]
  steps: GenerationStep[]
}
export type MockGenerationJob = GenerationJobBase & {
  version: 1
  mode: 'mock'
  deadline: number | null
  stepDurationMs: number
  failStep: GenerationStepId | null
}
export type ApiGenerationJob = GenerationJobBase & {
  mode: 'api'
  retryAt?: number
  state: 'loading' | 'active' | 'succeeded' | 'failed'
  audio: { url: string | null; expiresAt: string | null } | null
  script: { url: string | null; expiresAt: string | null } | null
  transcriptUrl: string | null
}
export type GenerationJob = MockGenerationJob | ApiGenerationJob
export type GenerationService = {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => GenerationJob | null
  start: (inputs: GenerationInput[], resumeOnly?: boolean) => void
  retry: () => void
  reset: () => void
}
