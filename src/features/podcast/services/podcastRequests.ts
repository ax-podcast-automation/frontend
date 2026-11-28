type RequestKind = 'submit' | 'status' | 'audio' | 'script' | 'transcript'

const missing: Record<RequestKind, string> = {
  submit: '생성 요청 API를 찾을 수 없습니다.',
  status: '이전 생성 작업을 찾을 수 없습니다.',
  audio: '음성 파일을 찾을 수 없습니다.',
  script: '대본 파일을 찾을 수 없습니다.',
  transcript: '재생용 대본을 찾을 수 없습니다.',
}

export const networkMessage = '서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.'

export function retryDeadline(value: string | null, now = Date.now()): number | undefined {
  if (!value) return
  const deadline = /^\d+$/.test(value.trim()) ? now + Number(value) * 1000 : Date.parse(value)
  if (Number.isFinite(deadline) && deadline > now && deadline <= 8.64e15) return deadline
}

export class PodcastRequestError extends Error {
  status: number
  retryAt?: number

  constructor(response: Response, kind: RequestKind) {
    const messages: Record<number, string> = {
      400: '기사 입력값과 배포 날짜를 확인해 주세요.',
      403: kind === 'submit'
        ? '제작 세션을 확인하지 못했습니다. 다시 시도해 주세요.'
        : '이 브라우저의 제작 세션에서 작업이나 결과를 열 수 없습니다.',
      404: missing[kind],
      410: '결과 이용 기간이 만료되었습니다.',
      413: '기사 입력이 너무 깁니다. 본문을 줄인 뒤 다시 시도해 주세요.',
      429: '생성 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.',
      500: '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      502: '서버에 일시적으로 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
      503: '서버에 일시적으로 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
      504: '서버 응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.',
    }
    const retryAt = retryDeadline(response.headers.get('Retry-After'))
    const message = messages[response.status] ?? '요청을 처리하지 못했습니다. 다시 시도해 주세요.'
    super(retryAt ? `${message} 다시 시도 가능 시각 ${new Date(retryAt).toLocaleTimeString('ko-KR')}` : message)
    this.status = response.status
    this.retryAt = retryAt
  }
}

export function responseError(error: unknown, fallback: string) {
  if (error instanceof PodcastRequestError) return error.message
  if (error instanceof TypeError) return networkMessage
  return fallback
}

export function resultUrl(base: string, runPath: string, endpoint: 'download' | 'script' | 'transcript', url: unknown) {
  const expected = `${runPath}/${endpoint}/`
  return url === expected ? base + expected : null
}

export async function checkArtifact(
  url: string, kind: 'audio' | 'script', signal: AbortSignal, fetcher: typeof fetch = fetch,
) {
  const response = await fetcher(url, {
    method: 'HEAD', cache: 'no-store', credentials: 'include', redirect: 'error', signal,
  })
  if (!response.ok) throw new PodcastRequestError(response, kind)
  const mimeType = kind === 'audio' ? 'audio/mpeg' : 'text/plain'
  if (response.headers.get('Content-Type')?.split(';')[0].trim() !== mimeType) {
    throw new Error('Unexpected download content type')
  }
}
