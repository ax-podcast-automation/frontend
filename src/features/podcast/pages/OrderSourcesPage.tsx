import { useNavigate } from 'react-router-dom'
import { CreationStepper } from '../components/CreationStepper'
import { useCreation } from '../hooks/useCreation'
import { SourceOrderList } from '../components/SourceOrderList'
import '../creation.css'
import '../order.css'

export function OrderSourcesPage() {
  const navigate = useNavigate()
  const { sources, draftReady } = useCreation()
  return (
    <div className="creation-page order-page">
      <header className="creation-header">
        <h1>팟캐스트 만들기</h1>
        <p>자료를 드래그하여 팟캐스트 순서를 변경하세요.</p>
      </header>
      <CreationStepper currentStep={2} />
      {draftReady ? <SourceOrderList /> : <p role="status">자료를 불러오고 있습니다.</p>}
      <footer className="creation-footer order-footer">
        <button type="button" className="creation-next" onClick={() => navigate('/podcasts/new')}>← 이전</button>
        <button type="button" className="creation-next" disabled={!sources.length} onClick={() => navigate('/podcasts/new/generate')}>생성 →</button>
      </footer>
    </div>
  )
}
