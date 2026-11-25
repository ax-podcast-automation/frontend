import pdfIcon from '../assets/pdf.svg'
import { fileFormat, formatFileSize, type CreationSource } from '../state/sources'

export function SourceList({ sources, onRemove }: { sources: CreationSource[]; onRemove: (id: string) => void }) {
  return (
    <section aria-labelledby="source-list-title">
      <div className="source-list-heading">
        <h2 id="source-list-title" className="creation-section-title">추가된 자료</h2>
        <span className="source-count" role="status" aria-label={`추가된 자료 ${sources.length}개`}>{sources.length}개</span>
      </div>
      {sources.length === 0 ? <p className="source-empty">파일 또는 기사 링크를 추가해 주세요.</p> : (
        <ol className="source-list">
          {sources.map((source, index) => {
            const name = source.kind === 'file' ? source.file.name : source.kind === 'link' ? source.url : source.title || '제목 없는 기사'
            const format = source.kind === 'file' ? fileFormat(source.file) : source.kind === 'link' ? 'URL' : '기사'
            const isPdf = source.kind === 'file' && (format === 'PDF' || source.file.type === 'application/pdf')
            return (
              <li key={source.id} className="source-item">
                <span className="source-index">{index + 1}</span>
                <span className="source-type-icon">{isPdf ? <img src={pdfIcon} alt="" /> : <span>{source.kind === 'file' ? 'FILE' : format}</span>}</span>
                <div className="source-description">
                  <p className="source-name">{name}</p>
                  <p className="source-meta">{format} · {source.kind === 'file' ? formatFileSize(source.file.size) : source.kind === 'link' ? '기사 링크' : source.publishedDate}</p>
                </div>
                <button type="button" className="source-remove" aria-label={`${name} 삭제`} onClick={() => onRemove(source.id)}>×</button>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
