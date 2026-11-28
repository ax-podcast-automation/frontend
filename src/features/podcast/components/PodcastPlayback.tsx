import { useCallback, useEffect, useRef, useState } from 'react'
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
  const audioUrl = job.audio?.url
  const { transcriptUrl } = job
  const player = useRef<HTMLAudioElement>(null)
  const scriptList = useRef<HTMLOListElement>(null)
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [segments, setSegments] = useState<TranscriptSegment[]>([])
  const [activeIndex, setActiveIndex] = useState(-1)
  const [audioError, setAudioError] = useState('')
  const [transcriptError, setTranscriptError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let objectUrl: string | undefined

    async function loadAudio(url: string) {
      try {
        const response = await fetch(url, { cache: 'no-store', credentials: 'include', signal })
        if (signal.aborted) return
        if (response.status === 410) {
          setAudioError('오디오 재생 기간이 만료되었습니다.')
          return
        }
        if (!response.ok || response.headers.get('Content-Type')?.split(';')[0].trim() !== 'audio/mpeg') {
          throw new Error('Audio is unavailable')
        }
        const blob = await response.blob()
        if (!blob.size) throw new Error('Empty audio file')
        if (signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setAudioSrc(objectUrl)
      } catch {
        if (!signal.aborted) setAudioError('오디오를 불러오지 못했습니다.')
      }
    }

    async function loadTranscript(url: string) {
      try {
        const response = await fetch(url, { cache: 'no-store', credentials: 'include', signal })
        if (signal.aborted) return
        if (response.status === 410) {
          setTranscriptError('대본 조회 기간이 만료되었습니다.')
          return
        }
        if (!response.ok) throw new Error('Transcript is unavailable')
        const data = await response.json() as { segments?: TranscriptSegment[] } | null
        if (!Array.isArray(data?.segments) || !data.segments.length || !data.segments.every(validSegment)) {
          throw new Error('Invalid transcript')
        }
        if (!signal.aborted) setSegments(data.segments)
      } catch {
        if (!signal.aborted) setTranscriptError('대본을 불러오지 못했습니다.')
      }
    }

    if (audioUrl) void loadAudio(audioUrl)
    if (transcriptUrl) void loadTranscript(transcriptUrl)
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [audioUrl, transcriptUrl])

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
    if (!audio) return
    audio.currentTime = startMs / 1000
    syncSentence()
    void audio.play().catch(() => { /* The native controls still allow playback. */ })
  }

  return (
    <section className="result-playback" aria-labelledby="result-playback-title">
      <h3 id="result-playback-title">오디오와 대본</h3>
      {audioSrc ? (
        <audio
          ref={player}
          src={audioSrc}
          controls
          preload="metadata"
          aria-label="팟캐스트 재생"
          onPlaying={syncSentence}
          onTimeUpdate={syncSentence}
          onSeeked={syncSentence}
          onEnded={() => setActiveIndex(-1)}
          onError={() => { setActiveIndex(-1); setAudioError('오디오를 재생하지 못했습니다.') }}
        />
      ) : (
        <p role="status">{audioError || (audioUrl ? '오디오를 불러오고 있습니다…' : '재생할 오디오가 없습니다.')}</p>
      )}
      {audioSrc && audioError && <p role="status">{audioError}</p>}

      {segments.length ? (
        <ol className="result-transcript" ref={scriptList} aria-label="방송 대본" tabIndex={0}>
          {segments.map((segment, index) => {
            const { start_ms: start } = segment
            return (
              <li key={index}>
                {audioSrc && start !== null ? (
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
        <p role="status">{transcriptError || (transcriptUrl ? '대본을 불러오고 있습니다…' : '표시할 대본이 없습니다.')}</p>
      )}
    </section>
  )
}
