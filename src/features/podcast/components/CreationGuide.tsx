import info from '../assets/info.png'
import divider from '../assets/article-entry/guide-divider.svg'

export function CreationGuide() {
  return (
    <aside className="creation-guide" aria-labelledby="creation-guide-title">
      <h2 id="creation-guide-title"><img src={info} width="25" height="25" alt="" />제작 안내</h2>
      <div><h3>1인 진행 형식</h3><p>한 명의 진행자가 주요 기사 내용을 전달하는 형식으로 제작됩니다.</p></div>
      <img className="guide-divider" src={divider} alt="" />
      <div><h3>2~3분 분량</h3><p>입력한 기사 내용을 바탕으로 핵심 정보를 담은 팟캐스트를 생성합니다.</p></div>
      <img className="guide-divider" src={divider} alt="" />
      <div><h3>방송 전 검토</h3><p>생성된 대본과 사실관계를 확인해 주세요.</p></div>
    </aside>
  )
}
