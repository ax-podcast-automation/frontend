import { useCallback, useEffect, useRef, useState } from 'react'
import { useDeadline } from '../hooks/useDeadline'
import { checkArtifact, PodcastRequestError, responseError } from '../services/podcastRequests'
import type { ApiGenerationJob } from '../types/generation.types'

type TranscriptSegment = {
  text: string
  start_ms: number | null
  end_ms: number | null
}

function validSegment(segment: TranscriptSegment): boolean {
  if (!segment || typeof segment.text !== 'string') return false
  const { start_ms: start, end_ms: end } = segment
  if (start === null && end === null) return true
  return start !== null && end !== null && Number.isSafeInteger(start) && Number.isSafeInteger(end)
    && start >= 0 && end > start
}

export function PodcastPlayback({ job }: { job: ApiGenerationJob }) {
  const expiresAt = job.audio?.expiresAt ?? job.script?.expiresAt
  const expired = useDeadline(expiresAt ? Date.parse(expiresAt) : undefined)
  const audioUrl = expired ? null : job.audio?.url
  const transcriptUrl = expired ? null : job.transcriptUrl
  const player = useRef<HTMLAudioElement>(null)
  const scriptList = useRef<HTMLOListElement>(null)
  const audioProbe = useRef<AbortController | null>(null)
  const [segments, setSegments] = useState<TranscriptSegment[]>([])
  const [activeIndex, setActiveIndex] = useState(-1)
  const [audioError, setAudioError] = useState('')
  const [transcriptError, setTranscriptError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function loadTranscript(url: string) {
      try {
        const response = await fetch(url, { cache: 'no-store', credentials: 'include', redirect: 'error', signal })
        if (signal.aborted) return
        if (!response.ok) throw new PodcastRequestError(response, 'transcript')
        const data = await response.json() as { segments?: TranscriptSegment[] } | null
        if (!Array.isArray(data?.segments) || !data.segments.length || !data.segments.every(validSegment)) {
          throw new Error('Invalid transcript')
        }
        if (!signal.aborted) setSegments(data.segments)
      } catch (error) {
        if (!signal.aborted) setTranscriptError(responseError(error, '대본을 불러오지 못했습니다.'))
      }
    }

    if (transcriptUrl) void loadTranscript(transcriptUrl)
    return () => controller.abort()
  }, [transcriptUrl])

  useEffect(() => () => audioProbe.current?.abort(), [audioUrl])

  async function reportAudioError(url: string) {
    if (audioProbe.current) return
    setActiveIndex(-1)
    const controller = new AbortController()
    audioProbe.current = controller
    try {
      await checkArtifact(url, 'audio', controller.signal)
      if (!controller.signal.aborted) setAudioError('오디오를 재생하지 못했습니다.')
    } catch (error) {
      if (!controller.signal.aborted) setAudioError(responseError(error, '오디오를 재생하지 못했습니다.'))
    } finally {
      if (audioProbe.current === controller) audioProbe.current = null
    }
  }

  const syncSentence = useCallback(() => {
    if (!player.current) return
    const position = player.current.currentTime * 1000
    setActiveIndex(segments.findIndex(({ start_ms: start, end_ms: end }) =>
      start !== null && end !== null && start <= position && position < end,
    ))
  }, [segments])

  useEffect(() => {
    if (activeIndex < 0) return
    const list = scriptList.current
    const highlighted = list?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!list || !highlighted) return

    const sentenceBounds = highlighted.getBoundingClientRect()
    const listBounds = list.getBoundingClientRect()
    if (sentenceBounds.top < listBounds.top || sentenceBounds.bottom > listBounds.bottom) {
      list.scrollTop += sentenceBounds.top - listBounds.top - (list.clientHeight - sentenceBounds.height) / 2
    }
  }, [activeIndex])

  function playFrom(startMs: number) {
    const audio = player.current
    if (!audio || expired) return
    audio.currentTime = startMs / 1000
    syncSentence()
    void audio.play().catch(() => { /* The native controls still allow playback. */ })
  }

  return (
    <section className="result-playback" aria-labelledby="result-playback-title">
      <h3 id="result-playback-title">오디오와 대본</h3>
      {audioUrl ? (
        <audio
          ref={player}
          src={audioUrl}
          controls
          crossOrigin="use-credentials"
          preload="metadata"
          aria-label="팟캐스트 재생"
          onPlaying={syncSentence}
          onTimeUpdate={syncSentence}
          onSeeked={syncSentence}
          onEnded={() => setActiveIndex(-1)}
          onCanPlay={() => setAudioError('')}
          onError={() => { void reportAudioError(audioUrl) }}
        />
      ) : (
        <p role="status">{expired ? '오디오 재생 기간이 만료되었습니다.' : '재생할 오디오가 없습니다.'}</p>
      )}
      {audioUrl && audioError && <p role="status">{audioError}</p>}

      {!expired && segments.length ? (
        <ol className="result-transcript" ref={scriptList} aria-label="방송 대본" tabIndex={0}>
          {segments.map((segment, index) => {
            const { start_ms: start } = segment
            return (
              <li key={index}>
                {audioUrl && start !== null ? (
                  <button
                    type="button"
                    className="transcript-segment"
                    aria-current={activeIndex === index ? 'true' : undefined}
                    onClick={() => playFrom(start)}
                  >
                    {segment.text}
                  </button>
                ) : <div className="transcript-segment">{segment.text}</div>}
              </li>
            )
          })}
        </ol>
      ) : (
        <p role="status">{expired ? '대본 조회 기간이 만료되었습니다.' : transcriptError || (transcriptUrl ? '대본을 불러오고 있습니다…' : '표시할 대본이 없습니다.')}</p>
      )}
    </section>
  )
}
