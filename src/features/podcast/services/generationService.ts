import { resolvePodcastApiBase } from '../../../../api-origins.ts'
import { createApiGenerationService } from './apiGenerationService'
import { createMockGenerationService } from './mockGenerationService'
import { generationStepIds, type GenerationStepId } from '../types/generation.types'

const podcastApiBase = resolvePodcastApiBase(import.meta.env.VITE_PODCAST_API_BASE_URL, import.meta.env.DEV)
const failure = import.meta.env.DEV ? import.meta.env.VITE_MOCK_GENERATION_FAIL_STEP : null
const duration = Number(import.meta.env.VITE_MOCK_GENERATION_STEP_MS)
let storage: Storage | undefined
try { storage = window.sessionStorage } catch { /* In-memory mode when browser storage is unavailable. */ }
export const generationService = podcastApiBase ? createApiGenerationService(podcastApiBase, { storage }) : createMockGenerationService({
  storage,
  stepDurationMs: Number.isFinite(duration) && duration > 0 ? duration : 2000,
  failStep: generationStepIds.includes(failure as GenerationStepId) ? failure as GenerationStepId : null,
})
