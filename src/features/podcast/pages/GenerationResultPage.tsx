import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import sampleAudio from '../assets/podcast-sample.mp3'
import { CreationStepper } from '../components/CreationStepper'
import { useCreation } from '../hooks/useCreation'
import { useGeneration } from '../hooks/useGeneration'
import type { GenerationJob } from '../types/generation.types'
import '../creation.css'
import '../generation.css'

const expiryFormat = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul',
})

function AudioDownload({ job, broadcastDate }: { job: GenerationJob; broadcastDate: string }) {
  const [downloading, setDownloading] = useState(false)
  const [expired, setExpired] = useState(false)
  const [message, setMessage] = useState('')
  const request = useRef<AbortController | null>(null)
  const sample = job.mode === 'mock'
  const audio = job.mode === 'api' ? job.audio : null
  const expiry = audio?.expiresAt ? Date.parse(audio.expiresAt) : NaN
  const filename = broadcastDate ? 'podcast_' + broadcastDate.replaceAll('-', '') + '.mp3' : 'podcast.mp3'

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
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal })
      if (response.status === 410) {
        setExpired(true)
        return
      }
      if (!response.ok || response.headers.get('Content-Type')?.split(';')[0].trim() !== 'audio/mpeg') {
        setMessage(response.status === 404 ? '다운로드할 음성 파일을 찾을 수 없습니다.' : '오디오를 받지 못했습니다. 다시 시도해 주세요.')
        return
      }
      const blob = await response.blob()
      if (!blob.size) {
        setMessage('오디오 파일이 비어 있습니다.')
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
      if (!controller.signal.aborted) setMessage('오디오를 받지 못했습니다. 연결 상태를 확인해 주세요.')
    } finally {
      request.current = null
      if (!controller.signal.aborted) setDownloading(false)
    }
  }

  const downloadMessage = expired ? '오디오 다운로드 기간이 만료되었습니다.'
    : message || (!sample && !audio?.url ? '다운로드할 음성 파일을 찾을 수 없습니다.' : '')

  return (
    <div className="result-audio">
      <div className="result-audio-details">
        <span className="result-format">MP3</span>
        <div>
          <h3>{sample ? '샘플 오디오' : '팟캐스트 오디오'}</h3>
          <p>{sample ? '다운로드를 확인할 수 있는 예시 파일입니다.' : filename}</p>
          {audio?.expiresAt && Number.isFinite(expiry) && (
            <p>다운로드 기한 <time dateTime={audio.expiresAt}>{expiryFormat.format(expiry)}</time></p>
          )}
        </div>
      </div>
      {sample ? (
        <a className="creation-next result-download" href={sampleAudio} download="podcast-sample.mp3">샘플 오디오 다운로드</a>
      ) : (
        <button
          type="button"
          className="creation-next result-download"
          disabled={!audio?.url || expired || downloading}
          onClick={() => { if (audio?.url) void download(audio.url) }}
        >
          {downloading ? '다운로드 중…' : '오디오 다운로드'}
        </button>
      )}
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
      <header className="creation-header"><h1>팟캐스트 만들기</h1><p>생성 결과를 확인하고 오디오를 다운로드하세요.</p></header>
      <CreationStepper currentStep={3} />
      <section className="result-card" aria-labelledby="result-title">
        <h2 id="result-title">{job.mode === 'mock' ? '샘플 결과가 준비되었습니다.' : '팟캐스트가 완성되었습니다.'}</h2>
        {broadcastDate && <p className="result-date">방송 배포 날짜 <time dateTime={broadcastDate}>{broadcastDate.replaceAll('-', '.')}</time></p>}
        <AudioDownload key={job.id} job={job} broadcastDate={broadcastDate} />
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
