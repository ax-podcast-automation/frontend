import { useLayoutEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { CreationStepper } from '../components/CreationStepper'
import { CreationGuide } from '../components/CreationGuide'
import { SourceList } from '../components/SourceList'
import { useCreation } from '../hooks/useCreation'
import calendar from '../assets/article-entry/date.svg'
import trash from '../assets/article-entry/trash.png'
import badge from '../assets/article-entry/badge.svg'
import '../creation.css'
import '../article-entry.css'

const MAX_ARTICLES = 5

type DateFieldProps = {
  label: string
  value: string
  placeholder: string
  required?: boolean
  disabled?: boolean
  onChange: (date: string) => void
}

function DateField({ label, value, placeholder, required = true, disabled = false, onChange }: DateFieldProps) {
  return (
    <label className="article-date-field" title={label}>
      <img className="figma-icon" src={calendar} alt="" />
      <span aria-hidden="true">{value ? value.replaceAll('-', '.') : placeholder}</span>
      <input
        type="date"
        aria-label={label}
        value={value}
        required={required}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onClick={(event) => event.currentTarget.showPicker?.()}
      />
    </label>
  )
}

function ArticleBodyInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const field = inputRef.current
    if (!field) return

    const fitHeight = () => {
      field.style.height = 'auto'
      const borderHeight = field.offsetHeight - field.clientHeight
      field.style.height = `${field.scrollHeight + borderHeight}px`
    }

    fitHeight()
    let width = field.getBoundingClientRect().width
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      const nextWidth = field.getBoundingClientRect().width
      if (nextWidth === width) return
      width = nextWidth
      fitHeight()
    })
    if (observer) observer.observe(field)
    else window.addEventListener('resize', fitHeight)
    document.fonts?.addEventListener('loadingdone', fitHeight)

    return () => {
      if (observer) observer.disconnect()
      else window.removeEventListener('resize', fitHeight)
      document.fonts?.removeEventListener('loadingdone', fitHeight)
    }
  }, [value])

  return (
    <textarea
      ref={inputRef}
      required
      value={value}
      onChange={(event) => {
        event.currentTarget.setCustomValidity('')
        onChange(event.currentTarget.value)
      }}
      placeholder="기사 내용을 입력하세요."
    />
  )
}

export function AddSourcesPage() {
  const { sources, draftReady, broadcastDate, setBroadcastDate, addArticles, updateArticle, removeSource } = useCreation()
  const navigate = useNavigate()
  const articles = sources.filter((source) => source.kind === 'article')
  const savedAttachments = sources.filter((source) => source.kind !== 'article')
  const available = Math.max(0, MAX_ARTICLES - savedAttachments.length)

  function setArticleCount(count: number) {
    if (count > articles.length) addArticles(count - articles.length)
    else articles.slice(count).forEach(({ id }) => removeSource(id))
  }

  return (
    <form
      className="creation-page article-entry-page"
      onSubmit={(event) => {
        event.preventDefault()
        const emptyField = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[type="text"], textarea'))
          .find((field) => !field.value.trim())
        if (emptyField) {
          emptyField.setCustomValidity('공백을 제외한 기사 내용을 입력해 주세요.')
          emptyField.reportValidity()
          return
        }
        if (sources.length) navigate('/podcasts/new/order')
      }}
    >
      <header className="creation-header">
        <h1>팟캐스트 만들기</h1>
        <p>기사를 첨부해 팟캐스트를 만들어보세요. 팟캐스트 배포 날짜는 팟캐스트 생성일 기준으로 만들어집니다.</p>
      </header>
      <CreationStepper />

      <div className="creation-columns">
        <div className="article-entry-main">
          <section aria-labelledby="article-settings-title">
            <h2 id="article-settings-title">팟캐스트 기본 설정</h2>
            <div className="article-settings">
              <div className="article-setting">
                <span>팟캐스트 배포 날짜</span>
                <DateField label="팟캐스트 배포 날짜" value={broadcastDate} placeholder="YYYY.MM.DD" disabled={!draftReady} required={articles.length > 0} onChange={setBroadcastDate} />
                <p>설정한 배포 날짜를 기준으로 방송 대본을 생성합니다.</p>
              </div>
              <label className="article-setting article-count-setting">
                <span>기사 개수</span>
                <span className="article-count-control">
                  <select
                    aria-label="기사 개수"
                    value={articles.length}
                    disabled={!draftReady || !available}
                    onChange={(event) => setArticleCount(Number(event.target.value))}
                  >
                    <option value={0} disabled>선택</option>
                    {Array.from({ length: available }, (_, index) => (
                      <option key={index + 1} value={index + 1}>{index + 1}개</option>
                    ))}
                  </select>
                  <span aria-hidden="true">&gt;</span>
                </span>
                <span className="article-setting-hint">최대 5개의 기사를 입력할 수 있습니다.</span>
              </label>
            </div>
          </section>

          <section className="article-entry-sources" aria-labelledby="articles-title">
            <div className="article-entry-heading">
              <h2 id="articles-title">기사 입력</h2>
              <span className="source-count" aria-live="polite">{articles.length}개</span>
            </div>
            <ol className="article-entry-list" role="list">
              {articles.map((article, index) => (
                <li className="article-entry-card" key={article.id}>
                  <div className="article-card-header">
                    <h3>
                      <span className="article-badge" aria-hidden="true">
                        <img className="figma-icon" src={badge} alt="" />
                        <span>{index + 1}</span>
                      </span>
                      기사{index + 1}
                    </h3>
                    <div className="article-card-actions">
                      <DateField label={'기사 ' + (index + 1) + ' 발행일'} value={article.publishedDate} placeholder="날짜" onChange={(publishedDate) => updateArticle(article.id, { publishedDate })} />
                      <button type="button" aria-label={'기사 ' + (index + 1) + ' 삭제'} className="article-delete" onClick={() => removeSource(article.id)}>
                        <img src={trash} width="14" height="14" alt="" />삭제
                      </button>
                    </div>
                  </div>
                  <label className="article-text-field">
                    <span>제목</span>
                    <input type="text" required value={article.title} onChange={(event) => {
                      event.currentTarget.setCustomValidity('')
                      updateArticle(article.id, { title: event.currentTarget.value })
                    }} placeholder="기사 제목을 입력하세요." />
                  </label>
                  <label className="article-text-field">
                    <span>내용</span>
                    <ArticleBodyInput value={article.body} onChange={(body) => updateArticle(article.id, { body })} />
                  </label>
                </li>
              ))}
            </ol>
          </section>

          {savedAttachments.length > 0 && <SourceList sources={savedAttachments} onRemove={removeSource} />}
        </div>
        <CreationGuide />
      </div>

      <footer className="creation-footer article-entry-footer">
        <button type="submit" className="creation-next" disabled={!sources.length}>다음 →</button>
      </footer>
    </form>
  )
}
