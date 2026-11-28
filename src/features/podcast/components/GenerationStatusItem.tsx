import completedIcon from '../assets/generation-completed.svg'
import processingIcon from '../assets/generation-processing.svg'
import pendingIcon from '../assets/generation-pending.svg'
import { generationStepLabels, type GenerationStep } from '../types/generation.types'

export function GenerationStatusItem({ step, retryDisabled, onRetry }: { step: GenerationStep; retryDisabled: boolean; onRetry: () => void }) {
  const suffix = { pending: '대기 중', processing: '중', completed: '완료', failed: '실패' }[step.status]
  return (
    <li className={`generation-status generation-status-${step.status}`}>
      <div className="generation-status-line">
        {step.status === 'failed' ? <span className="generation-error-icon" aria-hidden="true">!</span> : <img src={step.status === 'completed' ? completedIcon : step.status === 'processing' ? processingIcon : pendingIcon} alt="" />}
        <span>{generationStepLabels[step.id]} {suffix}</span>
      </div>
      {step.status === 'failed' && <div className="generation-error" role="alert"><p>{step.error}</p><button type="button" disabled={retryDisabled} onClick={onRetry}>재시도</button></div>}
    </li>
  )
}
