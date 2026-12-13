import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react'
import type { BlankPaperStyle, EditorPage } from '../types/editor'
import { getEffectiveDimensions } from '../lib/pdfEditor'
import { PageThumbnail } from './PageThumbnail'

interface SinglePageGridProps {
  pages: EditorPage[]
  thumbnails: Record<number, string>
  onMove: (fromIndex: number, toIndex: number) => void
  onRotate: (index: number) => void
  onDelete: (index: number) => void
  onInsertBlank: (index: number) => void
  onChangeBlankStyle: (index: number, style: BlankPaperStyle) => void
}

const PT_TO_MM = 25.4 / 72

function formatSizeMm(page: EditorPage): string {
  const { width, height } = getEffectiveDimensions(page)
  const w = Math.round(width * PT_TO_MM)
  const h = Math.round(height * PT_TO_MM)
  return `${w}×${h}mm`
}

const BLANK_STYLE_LABELS: Record<BlankPaperStyle, string> = {
  blank: '無地',
  grid: '5mm方眼',
  ruled: '7mm罫線',
}

export function SinglePageGrid({
  pages,
  thumbnails,
  onMove,
  onRotate,
  onDelete,
  onInsertBlank,
  onChangeBlankStyle,
}: SinglePageGridProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  return (
    <div className="pages-grid">
      {pages.map((page, index) => (
        <div
          key={page.id}
          className={`page-card ${dragOverIndex === index ? 'drag-over' : ''}`}
          draggable
          onDragStart={() => setDragIndex(index)}
          onDragOver={(e) => {
            e.preventDefault()
            if (dragIndex !== null && dragIndex !== index) {
              setDragOverIndex(index)
            }
          }}
          onDragLeave={() => {
            if (dragOverIndex === index) setDragOverIndex(null)
          }}
          onDrop={(e) => {
            e.preventDefault()
            if (dragIndex !== null && dragIndex !== index) {
              onMove(dragIndex, index)
            }
            setDragIndex(null)
            setDragOverIndex(null)
          }}
          onDragEnd={() => {
            setDragIndex(null)
            setDragOverIndex(null)
          }}
        >
          <div className="page-card-head">
            <span className="page-num">P.{index + 1}</span>
            {page.kind === 'source' ? (
              <span className="page-badge">元 P.{page.sourcePageIndex + 1}</span>
            ) : (
              <select
                aria-label={`P.${index + 1} 用紙タイプ`}
                className="page-badge blank"
                style={{ border: 'none', cursor: 'pointer' }}
                value={page.style}
                onChange={(e) =>
                  onChangeBlankStyle(index, e.target.value as BlankPaperStyle)
                }
              >
                {Object.entries(BLANK_STYLE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="thumb-stage">
            <PageThumbnail
              page={page}
              thumbnailUrl={
                page.kind === 'source'
                  ? thumbnails[page.sourcePageIndex]
                  : undefined
              }
              maxWidth={180}
              maxHeight={196}
            />
          </div>

          <div className="page-card-meta">
            <span>{formatSizeMm(page)}</span>
            <span>{page.userRotation !== 0 ? `回転 ${page.userRotation}°` : ''}</span>
          </div>

          <div className="page-card-actions">
            <div className="page-card-actions-group">
              <button
                type="button"
                className="btn-icon"
                title="前へ移動"
                aria-label={`P.${index + 1} を前へ移動`}
                disabled={index === 0}
                onClick={() => onMove(index, index - 1)}
              >
                <ArrowLeft size={15} />
              </button>
              <button
                type="button"
                className="btn-icon"
                title="次へ移動"
                aria-label={`P.${index + 1} を次へ移動`}
                disabled={index === pages.length - 1}
                onClick={() => onMove(index, index + 1)}
              >
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="btn-icon"
                title="90°回転"
                aria-label={`P.${index + 1} を90度回転`}
                onClick={() => onRotate(index)}
              >
                <RotateCw size={15} />
              </button>
            </div>
            <button
              type="button"
              className="btn-icon danger"
              title="このページを削除"
              aria-label={`P.${index + 1} を削除`}
              disabled={pages.length <= 1}
              onClick={() => onDelete(index)}
            >
              <Trash2 size={15} />
            </button>
          </div>

          <div className="insert-row">
            <button
              type="button"
              className="insert-mini-btn"
              onClick={() => onInsertBlank(index)}
              title="このページの前に白紙を挿入"
            >
              <Plus size={12} />
              前に挿入
            </button>
            <button
              type="button"
              className="insert-mini-btn"
              onClick={() => onInsertBlank(index + 1)}
              title="このページの後ろに白紙を挿入"
            >
              <Plus size={12} />
              後に挿入
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
