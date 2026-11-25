export function CreationStepper({ currentStep = 1 }: { currentStep?: 1 | 2 | 3 }) {
  return (
    <ol className="creation-stepper" aria-label="팟캐스트 제작 단계">
      {['자료 추가', '순서 설정', '생성'].map((label, index) => (
        <li key={label} aria-current={currentStep === index + 1 ? 'step' : undefined}>
          {index > 0 && <span className="step-separator" aria-hidden="true">&gt;</span>}
          <span className="step-label">{index + 1}. {label}</span>
        </li>
      ))}
    </ol>
  )
}
