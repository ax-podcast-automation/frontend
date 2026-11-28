import { generationStepIds, type ApiGenerationJob, type GenerationInput, type GenerationService, type GenerationStep } from '../types/generation.types.ts'

import { PodcastRequestError, responseError, resultUrl } from './podcastRequests.ts'

type SavedRun = { fingerprint: string; runId: string | null; retryAt?: number }
type ActiveRun = {
  inputs: GenerationInput[]
  fingerprint: string
  runId: string | null
  fetching: boolean
  restartOnRetry: boolean
}
type PodcastStatus = {
  run_id: string
  status: 'queued' | 'running' | 'succeeded' | 'failed'
  current_step: 'script' | 'audio' | null
  download_url: string | null
  script_download_url?: string | null
  transcript_url?: string | null
  expires_at: string | null
}
type ApiOptions = {
  storage?: Storage
  fetcher?: typeof fetch
  pollInterval?: number
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

function createPayload(inputs: GenerationInput[]) {
  const broadcastDate = inputs[0]?.broadcastDate
  if (!broadcastDate || inputs.some((input) => input.kind !== 'article' || !input.name.trim() || !input.body?.trim() || !input.publishedDate)) {
    throw new Error('기사 제목, 발행일, 본문과 배포 날짜를 모두 입력해 주세요.')
  }
  return {
    broadcast_date: broadcastDate,
    sources: inputs.map((input, index) => ({
      title: input.name,
      published_date: input.publishedDate,
      body_text: input.body,
      source_order: index + 1,
    })),
  }
}

function stepsFor(status: PodcastStatus['status'], index: number, error?: string): GenerationStep[] {
  return generationStepIds.map((id, step) => ({
    id,
    attempts: 0,
    status: status === 'succeeded' || step < index ? 'completed'
      : step > index || status === 'queued' ? 'pending'
        : status === 'failed' ? 'failed' : 'processing',
    ...(status === 'failed' && index === step ? { error } : {}),
  }))
}

export function createApiGenerationService(base: string, options: ApiOptions = {}): GenerationService {
  const apiBase = base.replace(/\/+$/, '')
  const key = 'podcast.api-generation.v1:' + apiBase
  const fetcher = options.fetcher ?? fetch
  const listeners = new Set<() => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let run: ActiveRun | undefined
  let job: ApiGenerationJob | null = null

  function readRun(fingerprint: string): SavedRun | null {
    try {
      const saved = JSON.parse(options.storage?.getItem(key) ?? 'null') as SavedRun | null
      if (saved?.fingerprint === fingerprint &&
          (saved.runId === null || (typeof saved.runId === 'string' && uuid.test(saved.runId)))) return saved
    } catch { /* Use the in-memory run if storage is unavailable. */ }
    return null
  }

  function saveRun(record: SavedRun | null) {
    try {
      if (record) options.storage?.setItem(key, JSON.stringify(record))
      else options.storage?.removeItem(key)
    } catch { /* Keep the run in memory. */ }
  }

  function publish(nextJob: ApiGenerationJob) {
    job = nextJob
    listeners.forEach((listener) => listener())
  }

  function stopPolling() {
    clearTimeout(timer)
    timer = undefined
  }

  function publishError(active: ActiveRun, message: string, retryAt?: number) {
    const current = job?.steps.findIndex((step) => step.status === 'processing') ?? -1
    publish({
      id: active.runId ?? '', mode: 'api', fingerprint: active.fingerprint, inputs: active.inputs,
      state: 'failed', retryAt, steps: stepsFor('failed', Math.max(0, current), message), audio: null, script: null, transcriptUrl: null,
    })
  }

  async function poll(active: ActiveRun) {
    if (active.fetching) return
    active.fetching = true
    try {
      if (!active.runId) {
        const payload = createPayload(active.inputs)
        const session = await fetcher(apiBase + '/api/podcasts/session/', {
          credentials: 'include',
          cache: 'no-store',
          redirect: 'error',
        })
        if (!session.ok) throw new PodcastRequestError(session, 'submit')
        const { csrf_token: csrfToken } = await session.json()
        if (typeof csrfToken !== 'string' || !csrfToken) {
          throw new Error('제작 요청을 준비하지 못했습니다. 다시 시도해 주세요.')
        }
        if (run !== active) return
        saveRun({ fingerprint: active.fingerprint, runId: null })
        const creation = await fetcher(apiBase + '/api/podcasts/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken },
          body: JSON.stringify(payload),
          credentials: 'include',
          cache: 'no-store',
          redirect: 'error',
        })
        if (!creation.ok) throw new PodcastRequestError(creation, 'submit')
        const { run_id: id } = await creation.json()
        if (typeof id !== 'string' || !uuid.test(id)) throw new Error('생성 작업 ID를 확인하지 못했습니다.')
        if (run !== active) return
        active.runId = id
        saveRun({ fingerprint: active.fingerprint, runId: id })
      }
      const id = active.runId
      const runPath = '/api/podcasts/' + id
      const response = await fetcher(apiBase + runPath + '/status/', { cache: 'no-store', credentials: 'include', redirect: 'error' })
      if (!response.ok) {
        active.restartOnRetry = response.status === 404
        throw new PodcastRequestError(response, 'status')
      }
      const result = await response.json() as PodcastStatus
      if (run !== active) return
      if (result.run_id !== id || !['queued', 'running', 'succeeded', 'failed'].includes(result.status)) {
        throw new Error('서버의 생성 상태를 확인하지 못했습니다.')
      }
      const succeeded = result.status === 'succeeded'
      active.restartOnRetry = result.status === 'failed'
      const index = result.current_step === 'audio' ? 2 : result.current_step === 'script' ? 1 : 0
      publish({
        id, mode: 'api', fingerprint: active.fingerprint, inputs: active.inputs,
        state: succeeded ? 'succeeded' : active.restartOnRetry ? 'failed' : 'active',
        steps: stepsFor(result.status, index, '팟캐스트 생성 중 오류가 발생했습니다.'),
        audio: succeeded ? {
          url: resultUrl(apiBase, runPath, 'download', result.download_url),
          expiresAt: result.expires_at,
        } : null,
        script: succeeded ? {
          url: resultUrl(apiBase, runPath, 'script', result.script_download_url),
          expiresAt: result.expires_at,
        } : null,
        transcriptUrl: succeeded ? resultUrl(apiBase, runPath, 'transcript', result.transcript_url) : null,
      })
    } catch (error) {
      if (run !== active) return
      const retryAt = error instanceof PodcastRequestError ? error.retryAt : undefined
      if (retryAt && !active.runId) saveRun({ fingerprint: active.fingerprint, runId: null, retryAt })
      publishError(active, responseError(error, '생성 요청 또는 상태를 확인하지 못했습니다.'), retryAt)
    } finally {
      active.fetching = false
      if (run === active && job?.state === 'active' && listeners.size) {
        timer = setTimeout(() => { timer = undefined; void poll(active) }, options.pollInterval ?? 2000)
      }
    }
  }

  function begin(inputs: GenerationInput[], fingerprint: string, runId: string | null, pending?: SavedRun) {
    stopPolling()
    const active = { inputs, fingerprint, runId, fetching: false, restartOnRetry: false }
    run = active
    if (pending) {
      publishError(active, '이전 생성 요청의 접수 여부를 확인하지 못했습니다. 다시 시도 버튼으로 요청을 확인해 주세요.', pending.retryAt)
      return
    }
    publish({
      id: runId ?? '', mode: 'api', inputs, fingerprint,
      state: 'loading', steps: stepsFor('queued', 0), audio: null, script: null, transcriptUrl: null,
    })
    void poll(active)
  }

  return {
    getSnapshot: () => job,
    subscribe: (listener) => {
      listeners.add(listener)
      if (run && job?.state === 'active' && timer === undefined) void poll(run)
      return () => { listeners.delete(listener); if (!listeners.size) stopPolling() }
    },
    start: (inputs, resumeOnly = false) => {
      if (!inputs.length) return
      const fingerprint = JSON.stringify(inputs)
      if (run?.fingerprint === fingerprint) return
      const saved = readRun(fingerprint)
      if (resumeOnly && !saved) return
      begin(inputs, fingerprint, saved?.runId ?? null, saved?.runId === null ? saved : undefined)
    },
    reset: () => {
      stopPolling()
      run = undefined
      saveRun(null)
      job = null
      listeners.forEach((listener) => listener())
    },
    retry: () => {
      if (!run || run.fetching || job?.state !== 'failed' || (job.retryAt ?? 0) > Date.now()) return
      const runId = run.restartOnRetry ? null : run.runId
      if (!runId) saveRun({ fingerprint: run.fingerprint, runId: null })
      begin(run.inputs, run.fingerprint, runId)
    },
  }
}
