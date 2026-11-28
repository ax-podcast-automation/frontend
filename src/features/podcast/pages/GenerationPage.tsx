import { Navigate, useNavigate } from 'react-router-dom'
import { CreationStepper } from '../components/CreationStepper'
import { useCreation } from '../hooks/useCreation'
import { GenerationProgress } from '../components/GenerationProgress'
import { useGeneration } from '../hooks/useGeneration'
import '../creation.css'
import '../generation.css'

function ActiveGeneration() {
  const { sources } = useCreation()
  const { job, retry } = useGeneration(sources)
  const completed = !!job?.steps.every((step) => step.status === 'completed')
  const navigate = useNavigate()
  return (
    <div className="creation-page generation-page">
      <header className="creation-header"><h1>팟캐스트 만들기</h1><p>기사를 첨부해 팟캐스트를 만들어보세요.</p></header>
      <CreationStepper currentStep={3} />
      {job ? <GenerationProgress job={job} onRetry={retry} /> : <p role="status">생성 준비 중입니다.</p>}
      <footer className="creation-footer">
        <button
          type="button"
          className="creation-next"
          disabled={!completed}
          title={completed ? undefined : '생성이 완료되면 결과를 확인할 수 있습니다.'}
          onClick={() => navigate('/podcasts/new/result')}
        >
          결과 확인 →
        </button>
      </footer>
    </div>
  )
}

export function GenerationPage() {
  const { sources, draftReady } = useCreation()
  if (!draftReady) return <p role="status">자료를 불러오고 있습니다.</p>
  if (!sources.length) return <Navigate to="/podcasts/new" replace />
  return <ActiveGeneration />
}
