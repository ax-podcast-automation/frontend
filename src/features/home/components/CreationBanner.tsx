import { Link } from 'react-router-dom'

export function CreationBanner() {
  return (
    <section className="creation-banner" aria-labelledby="creation-title">
      <h2 id="creation-title">새로운 팟캐스트를 만들어 보세요.</h2>
      <p>기사를 추가하면 AI가 대화형 팟캐스트를 제작합니다.</p>
      <Link to="/podcasts/new" className="create-button">+ 새 팟캐스트 만들기</Link>
    </section>
  )
}
