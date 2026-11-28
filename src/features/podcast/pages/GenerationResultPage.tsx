import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { CreationStepper } from '../components/CreationStepper'
import { PodcastPlayback } from '../components/PodcastPlayback'
import { useCreation } from '../hooks/useCreation'
import { useGeneration } from '../hooks/useGeneration'
import type { ApiGenerationJob } from '../types/generation.types'
import '../creation.css'
import '../generation.css'

const expiryFormat = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul',
})

function ResultDownload({ job, broadcastDate, format }: {
  job: ApiGenerationJob
  broadcastDate: string
  format: 'MP3' | 'TXT'
}) {
  const [downloading, setDownloading] = useState(false)
  const [expired, setExpired] = useState(false)
  const [message, setMessage] = useState('')
  const request = useRef<AbortController | null>(null)
  const isAudio = format === 'MP3'
  const label = isAudio ? '오디오' : '대본'
  const fileLabel = isAudio ? '음성 파일' : '대본 파일'
  const mimeType = isAudio ? 'audio/mpeg' : 'text/plain'
  const artifact = isAudio ? job.audio : job.script
  const expiresAt = artifact?.expiresAt
  const expiry = expiresAt ? Date.parse(expiresAt) : NaN
  const dateSuffix = broadcastDate ? '_' + broadcastDate.replaceAll('-', '') : ''
  const filename = isAudio ? 'podcast' + dateSuffix + '.mp3' : 'podcast_script' + dateSuffix + '.txt'

  useEffect(() => {
    if (!Number.isFinite(expiry)) return
    const timer = setTimeout(() => setExpired(true), Math.max(0, expiry - Date.now()))
    return () => clearTimeout(timer)
  }, [expiry])

  useEffect(() => () => request.current?.abort(), [])

  async function download(url: string) {
    if (request.current || expired) return
    if (expiry <= Date.now()) {
      setExpired(true)
      return
    }
    const controller = new AbortController()
    request.current = controller
    setDownloading(true)
    setMessage('')
    try {
      const response = await fetch(url, { cache: 'no-store', credentials: 'include', signal: controller.signal })
      if (response.status === 410) {
        setExpired(true)
        return
      }
      if (!response.ok || response.headers.get('Content-Type')?.split(';')[0].trim() !== mimeType) {
        setMessage(response.status === 404 ? '다운로드할 ' + fileLabel + '을 찾을 수 없습니다.' : '다운로드에 실패했습니다. 다시 시도해 주세요.')
        return
      }
      const blob = await response.blob()
      if (!blob.size) {
        setMessage(fileLabel + '이 비어 있습니다.')
        return
      }
      if (controller.signal.aborted) return

      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch {
      if (!controller.signal.aborted) setMessage('다운로드에 실패했습니다. 연결 상태를 확인해 주세요.')
    } finally {
      request.current = null
      if (!controller.signal.aborted) setDownloading(false)
    }
  }

  const downloadMessage = expired ? label + ' 다운로드 기간이 만료되었습니다.'
    : message || (!artifact?.url ? '다운로드할 ' + fileLabel + '을 찾을 수 없습니다.' : '')

  return (
    <div className="result-file">
      <div className="result-file-details">
        <span className="result-format">{format}</span>
        <div>
          <h3>팟캐스트 {label}</h3>
          <p>{filename}</p>
          {expiresAt && Number.isFinite(expiry) && (
            <p>다운로드 기한 <time dateTime={expiresAt}>{expiryFormat.format(expiry)}</time></p>
          )}
        </div>
      </div>
      <button
        type="button"
        className="creation-next result-download"
        disabled={!artifact?.url || expired || downloading}
        onClick={() => { if (artifact?.url) void download(artifact.url) }}
      >
        {downloading ? '다운로드 중…' : label + ' 다운로드'}
      </button>
      {downloadMessage && <p className="result-download-message" role="status">{downloadMessage}</p>}
    </div>
  )
}

function ResultContent() {
  const { sources, broadcastDate } = useCreation()
  const { job } = useGeneration(sources, true)
  if (!job) return (
    <div className="creation-page result-page">
      <p role="status">확인할 생성 결과가 없습니다.</p>
      <Link className="creation-next result-download" to="/podcasts/new/order">← 순서 설정</Link>
    </div>
  )
  if (job.mode === 'api' && job.state === 'loading') return <p role="status">결과를 불러오고 있습니다.</p>
  if (!job.steps.every((step) => step.status === 'completed')) return <Navigate to="/podcasts/new/generate" replace />

  return (
    <div className="creation-page result-page">
      <header className="creation-header"><h1>팟캐스트 만들기</h1>{job.mode === 'api' && <p>팟캐스트를 재생하고 오디오와 대본을 다운로드하세요.</p>}</header>
      <CreationStepper currentStep={3} />
      <section className="result-card" aria-labelledby="result-title">
        <h2 id="result-title">{job.mode === 'mock' ? '샘플 작업이 완료되었습니다.' : '팟캐스트가 완성되었습니다.'}</h2>
        {broadcastDate && <p className="result-date">방송 배포 날짜 <time dateTime={broadcastDate}>{broadcastDate.replaceAll('-', '.')}</time></p>}
        {job.mode === 'api' && (
          <>
            <PodcastPlayback key={job.id + '-playback'} job={job} />
            <ResultDownload key={job.id + '-audio'} job={job} broadcastDate={broadcastDate} format="MP3" />
            <ResultDownload key={job.id + '-script'} job={job} broadcastDate={broadcastDate} format="TXT" />
          </>
        )}
      </section>
      <footer className="creation-footer">
        <Link className="creation-next result-download" to="/podcasts/new/order">← 순서 설정</Link>
        <Link className="creation-next result-download" to="/" replace>완료</Link>
      </footer>
    </div>
  )
}

export function GenerationResultPage() {
  const { sources, draftReady } = useCreation()
  if (!draftReady) return <p role="status">자료를 불러오고 있습니다.</p>
  if (!sources.length) return <Navigate to="/podcasts/new" replace />
  return <ResultContent />
}
