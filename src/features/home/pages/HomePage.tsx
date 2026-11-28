import featureSelection from '../../../assets/figma/home/feature-selection.svg'
import featureContext from '../../../assets/figma/home/feature-context.svg'
import featureVoice from '../../../assets/figma/home/feature-voice.svg'
import stepCircle from '../../../assets/figma/home/step-circle.svg'
import stepInput from '../../../assets/figma/home/step-input.svg'
import stepAnalysis from '../../../assets/figma/home/step-analysis.svg'
import stepScript from '../../../assets/figma/home/step-script.svg'
import stepAudio from '../../../assets/figma/home/step-audio.svg'
import stepArrow from '../../../assets/figma/home/step-arrow.svg'
import { CreationBanner } from '../components/CreationBanner'
import '../home.css'

const features = [
  {
    title: '핵심 정보 선별',
    description: '단순한 문장 요약이 아닌 기사 내 중요 문장을 선별하여 핵심 정보의 누락을 줄입니다.',
    icon: featureSelection,
  },
  {
    title: '문맥 기반 기사 분석',
    description: '문장 간의 관계와 전체 기사 흐름을 고려하여 원문의 의미를 유지합니다.',
    icon: featureContext,
  },
  {
    title: '아나운서 음성 기반 TTS',
    description: '아나운서의 목소리를 기반으로 음성을 생성하여 방송국 고유의 전달 방식과 정체성을 유지합니다.',
    icon: featureVoice,
  },
]

const steps = [
  { label: '기사 입력', icon: stepInput },
  { label: '핵심 정보 분석', icon: stepAnalysis },
  { label: '방송 대본 생성', icon: stepScript },
  { label: 'tts 생성', icon: stepAudio },
]

export function HomePage() {
  return (
    <div className="home-page">
      <header className="home-header">
        <h1>경희대학교 방송국 VOU</h1>
        <p>[경희대학교 국제캠퍼스 VOU] X [둥실둥실]</p>
      </header>
      <CreationBanner />

      <section className="home-service" aria-labelledby="service-title">
        <h2 id="service-title">서비스 소개</h2>
        <p className="service-tagline">캠퍼스 뉴스, 기사에서 목소리로</p>
        <p className="service-copy">
          교내 기사를 바탕으로 방송용 대본 작성과 음성 생성을 자동화하여 콘텐츠 제작에 필요한 시간과 부담을 줄이고,{' '}
          <br />
          캠퍼스 소식을 효과적으로 전달할 수 있도록 지원합니다.
        </p>
        <ul className="service-features">
          {features.map(({ title, description, icon }) => (
            <li className="service-feature" key={title}>
              <h3><img className="figma-icon" src={icon} alt="" />{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-workflow" aria-labelledby="workflow-title">
        <h2 id="workflow-title">팟캐스트 제작 과정</h2>
        <ol className="workflow-steps" role="list">
          {steps.map(({ label, icon }, index) => (
            <li className="workflow-step" key={label}>
              <span className="workflow-badge" aria-hidden="true">
                <img className="figma-icon" src={stepCircle} alt="" />
                <img className="figma-icon" src={icon} alt="" />
              </span>
              <span className="workflow-number">Step 0{index + 1}</span>
              <span className="workflow-label">{label}</span>
              {index < steps.length - 1 && <img className="figma-icon workflow-arrow" src={stepArrow} alt="" />}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
