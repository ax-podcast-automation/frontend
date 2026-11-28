import { useDeadline } from '../hooks/useDeadline'
import generationIcon from '../assets/generation.svg'
import type { GenerationJob } from '../types/generation.types'
import { GenerationStatusItem } from './GenerationStatusItem'

const messages = {
  completed: {
    title: '팟캐스트 생성이 완료되었습니다.',
    description: '결과 확인 버튼을 눌러 다음 화면으로 이동해 주세요.',
  },
  failed: {
    title: '팟캐스트 생성을 완료하지 못했습니다.',
    description: '오류 메시지를 확인한 뒤 다시 시도해 주세요.',
  },
  waiting: {
    title: '팟캐스트 생성 요청이 대기 중입니다.',
    description: '작업이 시작되면 진행 상태가 표시됩니다.',
  },
  active: {
    title: '팟캐스트를 생성하고 있습니다.',
    description: '첨부한 자료를 바탕으로 1인 진행형 팟캐스트를 만들고 있어요.',
  },
}

export function GenerationProgress({ job, onRetry }: { job: GenerationJob; onRetry: () => void }) {
  const retryAt = job.mode === 'api' ? job.retryAt : undefined
  const retryReady = useDeadline(retryAt)
  const completed = job.steps.every((step) => step.status === 'completed')
  const failed = job.steps.some((step) => step.status === 'failed')
  const waiting = job.steps.every((step) => step.status === 'pending')
  const message = messages[completed ? 'completed' : failed ? 'failed' : waiting ? 'waiting' : 'active']
  return (
    <section className="generation-progress" aria-labelledby="generation-title">
      <img className="generation-main-icon" src={generationIcon} alt="" />
      <div className="generation-message">
        <h2 className="generation-heading" id="generation-title">{message.title}</h2>
        <p className="generation-description">{message.description}</p>
        {Object.values(messages).filter((candidate) => candidate !== message).map((candidate) => (
          <div className="generation-message-measure" aria-hidden="true" key={candidate.title}>
            <span className="generation-heading">{candidate.title}</span>
            <span className="generation-description">{candidate.description}</span>
          </div>
        ))}
      </div>
      <ol className="generation-status-list" aria-live="polite" aria-relevant="text additions">
        {job.steps.map((step) => <GenerationStatusItem key={step.id} step={step} retryDisabled={!!retryAt && !retryReady} onRetry={onRetry} />)}
      </ol>
    </section>
  )
}
