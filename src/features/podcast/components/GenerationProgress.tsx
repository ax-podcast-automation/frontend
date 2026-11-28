import { useDeadline } from '../hooks/useDeadline'
import generationIcon from '../assets/generation.svg'
import type { GenerationJob } from '../types/generation.types'
import { GenerationStatusItem } from './GenerationStatusItem'

export function GenerationProgress({ job, onRetry }: { job: GenerationJob; onRetry: () => void }) {
  const retryAt = job.mode === 'api' ? job.retryAt : undefined
  const retryReady = useDeadline(retryAt)
  const completed = job.steps.every((step) => step.status === 'completed')
  const failed = job.steps.some((step) => step.status === 'failed')
  const waiting = job.steps.every((step) => step.status === 'pending')
  const title = completed ? '팟캐스트 생성이 완료되었습니다.'
    : failed ? '팟캐스트 생성을 완료하지 못했습니다.'
      : waiting ? '팟캐스트 생성 요청이 대기 중입니다.' : '팟캐스트를 생성하고 있습니다.'
  const description = completed ? '결과 확인 버튼을 눌러 다음 화면으로 이동해 주세요.'
    : failed ? '오류 메시지를 확인한 뒤 다시 시도해 주세요.'
      : waiting ? '작업이 시작되면 진행 상태가 표시됩니다.' : '첨부한 자료를 바탕으로 1인 진행형 팟캐스트를 만들고 있어요.'
  return (
    <section className="generation-progress" aria-labelledby="generation-title">
      <img className="generation-main-icon" src={generationIcon} alt="" />
      <h2 id="generation-title">{title}</h2>
      <p className="generation-description">{description}</p>
      <ol className="generation-status-list" aria-live="polite" aria-relevant="text additions">
        {job.steps.map((step) => <GenerationStatusItem key={step.id} step={step} retryDisabled={!!retryAt && !retryReady} onRetry={onRetry} />)}
      </ol>
    </section>
  )
}
