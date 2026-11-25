import { generationStepIds, type MockGenerationJob, type GenerationService, type GenerationStep, type GenerationStepId } from '../types/generation.types.ts'

export const MOCK_JOB_STORAGE_KEY = 'podcast.mock-generation.v1'
type StorageAdapter = Pick<Storage, 'getItem' | 'setItem'>
type MockOptions = {
  storage?: StorageAdapter
  stepDurationMs?: number
  failStep?: GenerationStepId | null
  now?: () => number
  schedule?: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>
  cancel?: (timer: ReturnType<typeof setTimeout>) => void
}

export function restoreMockJob(raw: string | null): MockGenerationJob | null {
  try {
    const job = JSON.parse(raw ?? 'null') as MockGenerationJob | null
    if (!job || job.version !== 1 || job.mode !== 'mock' || typeof job.id !== 'string' || !Array.isArray(job.inputs) || !job.inputs.length) return null
    if (!job.inputs.every((input) => input && typeof input.id === 'string' && typeof input.name === 'string' && ['file', 'link', 'article'].includes(input.kind))) return null
    if (job.fingerprint !== JSON.stringify(job.inputs) || !Number.isFinite(job.stepDurationMs) || job.stepDurationMs <= 0) return null
    if (job.failStep !== null && !generationStepIds.includes(job.failStep)) return null
    if (!Array.isArray(job.steps) || job.steps.length !== 3) return null
    let unfinished = false
    for (let index = 0; index < 3; index++) {
      const step = job.steps[index]
      if (!step || step.id !== generationStepIds[index] || !Number.isInteger(step.attempts) || step.attempts < 0) return null
      if (unfinished ? step.status !== 'pending' : !['completed', 'processing', 'failed'].includes(step.status)) return null
      if (step.status !== 'completed') unfinished = true
      if (step.error !== undefined && typeof step.error !== 'string') return null
    }
    const processing = job.steps.some((step) => step.status === 'processing')
    if (processing ? !Number.isFinite(job.deadline) : job.deadline !== null) return null
    return job
  } catch { return null }
}

// Local timers only. No network, LLM, or TTS work happens in this adapter.
export function createMockGenerationService(options: MockOptions = {}): GenerationService {
  const now = options.now ?? Date.now
  const schedule = options.schedule ?? setTimeout
  const cancel = options.cancel ?? clearTimeout
  const listeners = new Set<() => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let job: MockGenerationJob | null = null
  try { job = restoreMockJob(options.storage?.getItem(MOCK_JOB_STORAGE_KEY) ?? null) } catch { /* memory fallback */ }
  const stop = () => { if (timer !== undefined) { cancel(timer); timer = undefined } }
  const publish = () => {
    try { options.storage?.setItem(MOCK_JOB_STORAGE_KEY, JSON.stringify(job)) } catch { /* memory fallback */ }
    listeners.forEach((listener) => listener())
  }
  const tick = () => {
    stop()
    if (!job) return
    let changed = false
    while (job.deadline !== null && job.deadline <= now()) {
      const index = job.steps.findIndex((step) => step.status === 'processing')
      if (index < 0) break
      const steps: GenerationStep[] = job.steps.map((step) => ({ ...step }))
      const step = steps[index]
      if (job.failStep === step.id && step.attempts === 0) {
        step.status = 'failed'
        step.error = '이 단계를 완료하지 못했습니다. 다시 시도해 주세요.'
        job = { ...job, steps, deadline: null }
      } else {
        step.status = 'completed'
        if (steps[index + 1]) steps[index + 1].status = 'processing'
        job = { ...job, steps, deadline: steps[index + 1] ? job.deadline + job.stepDurationMs : null }
      }
      changed = true
    }
    if (changed) publish()
    if (job.deadline !== null && listeners.size) timer = schedule(tick, Math.max(0, job.deadline - now()))
  }
  return {
    getSnapshot: () => job,
    subscribe: (listener) => {
      listeners.add(listener)
      tick()
      return () => { listeners.delete(listener); if (!listeners.size) stop() }
    },
    start: (inputs, resumeOnly = false) => {
      if (!inputs.length) return
      const fingerprint = JSON.stringify(inputs)
      if (job?.fingerprint !== fingerprint) {
        if (resumeOnly) return
        const stepDurationMs = Math.max(1, options.stepDurationMs ?? 2000)
        job = {
          version: 1, mode: 'mock', id: crypto.randomUUID(), inputs, fingerprint,
          steps: generationStepIds.map((id, index) => ({ id, status: index === 0 ? 'processing' : 'pending', attempts: 0 })),
          deadline: now() + stepDurationMs, stepDurationMs, failStep: options.failStep ?? null,
        }
        publish()
      }
      tick()
    },
    reset: () => {
      stop()
      job = null
      publish()
    },
    retry: () => {
      if (!job) return
      const index = job.steps.findIndex((step) => step.status === 'failed')
      if (index < 0) return
      const steps = job.steps.map((step) => ({ ...step }))
      steps[index] = { id: steps[index].id, status: 'processing', attempts: steps[index].attempts + 1 }
      job = { ...job, steps, deadline: now() + job.stepDurationMs }
      publish()
      tick()
    },
  }
}
