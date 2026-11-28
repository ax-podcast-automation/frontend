import { createApiGenerationService } from './apiGenerationService'
import { createMockGenerationService } from './mockGenerationService'
import { generationStepIds, type GenerationStepId } from '../types/generation.types'

const podcastApiBase = import.meta.env.VITE_PODCAST_API_BASE_URL?.trim()
const failure = import.meta.env.DEV ? import.meta.env.VITE_MOCK_GENERATION_FAIL_STEP : null
const duration = Number(import.meta.env.VITE_MOCK_GENERATION_STEP_MS)
let storage: Storage | undefined
try { storage = window.sessionStorage } catch { /* In-memory mode when browser storage is unavailable. */ }
export const generationService = podcastApiBase ? createApiGenerationService(podcastApiBase, { storage }) : createMockGenerationService({
  storage,
  stepDurationMs: Number.isFinite(duration) && duration > 0 ? duration : 2000,
  failStep: generationStepIds.includes(failure as GenerationStepId) ? failure as GenerationStepId : null,
})
