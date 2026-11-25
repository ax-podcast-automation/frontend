import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { fileFormat, formatFileSize, type CreationSource } from '../state/sources'
import handle from '../assets/drag-handle.svg'
import pdfIcon from '../assets/order-pdf.svg'

type SortableSourceCardProps = {
  source: CreationSource
  index: number
  onRemove: (id: string) => void
}

export function SortableSourceCard({ source, index, onRemove }: SortableSourceCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: source.id })
  const name = source.kind === 'file' ? source.file.name : source.kind === 'link' ? source.url : source.title || '제목 없는 기사'
  const format = source.kind === 'file' ? fileFormat(source.file) : source.kind === 'link' ? 'URL' : '기사'
  const isArticle = source.kind === 'article'
  const isPdf = source.kind === 'file' && (format === 'PDF' || source.file.type === 'application/pdf')
  return (
    <li ref={setNodeRef} className={`order-source-card${isArticle ? ' order-source-card--article' : ''}${isDragging ? ' is-dragging' : ''}`} style={{ transform: CSS.Transform.toString(transform ? { ...transform, x: 0 } : null), transition }}>
      <button ref={setActivatorNodeRef} type="button" className="order-drag-handle" {...attributes} {...listeners} aria-label={`${index + 1}번 자료 ${name} 순서 변경`}>
        <img src={handle} alt="" />
      </button>
      <span className="order-source-number">{index + 1}</span>
      {!isArticle && (
        <span className="order-source-icon">{isPdf ? <img src={pdfIcon} alt="" /> : <span>{source.kind === 'file' ? 'FILE' : format}</span>}</span>
      )}
      <div className="order-source-description">
        <p className="order-source-name" title={name}>{name}</p>
        {!isArticle && <p className="order-source-meta">{format} · {source.kind === 'file' ? formatFileSize(source.file.size) : '기사 링크'}</p>}
      </div>
      <button type="button" className="order-source-remove" disabled={isDragging} aria-label={`${name} 삭제`} onClick={() => onRemove(source.id)}>{isArticle ? 'x' : '×'}</button>
    </li>
  )
}
