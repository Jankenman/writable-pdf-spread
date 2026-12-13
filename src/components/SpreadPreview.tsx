import { Plus } from 'lucide-react'
import type { EditorPage, ExportSettings } from '../types/editor'
import { computeSpreadSlots, getEffectiveDimensions } from '../lib/pdfEditor'
import { PageThumbnail } from './PageThumbnail'

interface SpreadPreviewProps {
  pages: EditorPage[]
  thumbnails: Record<number, string>
  settings: ExportSettings
  onInsertBlankAt: (index: number) => void
}

const PT_TO_MM = 25.4 / 72

export function SpreadPreview({
  pages,
  thumbnails,
  settings,
  onInsertBlankAt,
}: SpreadPreviewProps) {
  const slots = computeSpreadSlots(pages, settings)

  const pageIndexMap = new Map<string, number>()
  pages.forEach((p, idx) => pageIndexMap.set(p.id, idx))

  return (
    <div className="spread-list">
      {slots.map((slot, slotIdx) => {
        const leftDim = slot.left
          ? getEffectiveDimensions(slot.left)
          : slot.right
            ? getEffectiveDimensions(slot.right)
            : { width: 595, height: 842 }
        const rightDim = slot.right
          ? getEffectiveDimensions(slot.right)
          : leftDim

        const spreadW = slot.isSinglePage
          ? leftDim.width
          : leftDim.width + rightDim.width
        const spreadH = slot.isSinglePage
          ? leftDim.height
          : Math.max(leftDim.height, rightDim.height)

        const maxPreviewW = slot.isSinglePage ? 260 : 520
        const maxPreviewH = 260
        const scale = Math.min(maxPreviewW / spreadW, maxPreviewH / spreadH)

        const sheetW = Math.round(spreadW * scale)
        const sheetH = Math.round(spreadH * scale)
        const leftW = Math.round(leftDim.width * scale)
        const rightW = Math.round(rightDim.width * scale)

        const widthMm = Math.round(spreadW * PT_TO_MM)
        const heightMm = Math.round(spreadH * PT_TO_MM)

        const leftIdx = slot.left ? pageIndexMap.get(slot.left.id) : undefined
        const rightIdx = slot.right ? pageIndexMap.get(slot.right.id) : undefined

        return (
          <div key={slot.id} className="spread-card">
            <div className="spread-card-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong style={{ color: 'var(--text-strong)', fontSize: '0.92rem' }}>
                  出力 P.{slotIdx + 1}：{slot.label}
                </strong>
                <span className="page-badge">
                  {widthMm}×{heightMm}mm
                </span>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {leftIdx !== undefined && !slot.isSinglePage && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onInsertBlankAt(leftIdx)}
                  >
                    <Plus size={13} />
                    P.{leftIdx + 1}の前に白紙
                  </button>
                )}
                {rightIdx !== undefined && !slot.isSinglePage && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onInsertBlankAt(rightIdx + 1)}
                  >
                    <Plus size={13} />
                    P.{rightIdx + 1}の後に白紙
                  </button>
                )}
              </div>
            </div>

            <div className="spread-stage">
              <div
                className="spread-sheet"
                style={{ width: sheetW, height: sheetH }}
              >
                {slot.isSinglePage ? (
                  <div
                    className="spread-half"
                    style={{ width: sheetW, height: sheetH }}
                  >
                    {slot.left && (
                      <>
                        <PageThumbnail
                          page={slot.left}
                          thumbnailUrl={
                            slot.left.kind === 'source'
                              ? thumbnails[slot.left.sourcePageIndex]
                              : undefined
                          }
                          maxWidth={sheetW}
                          maxHeight={sheetH}
                        />
                        {leftIdx !== undefined && (
                          <span className="spread-slot-tag">
                            P.{leftIdx + 1}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <>
                    <div
                      className="spread-half"
                      style={{ width: leftW, height: sheetH }}
                    >
                      {slot.left ? (
                        <>
                          <PageThumbnail
                            page={slot.left}
                            thumbnailUrl={
                              slot.left.kind === 'source'
                                ? thumbnails[slot.left.sourcePageIndex]
                                : undefined
                            }
                            maxWidth={leftW}
                            maxHeight={sheetH}
                          />
                          {leftIdx !== undefined && (
                            <span className="spread-slot-tag">
                              P.{leftIdx + 1}
                            </span>
                          )}
                        </>
                      ) : (
                        <span
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          余白（白紙）
                        </span>
                      )}
                    </div>

                    {settings.drawCenterLine && (
                      <div
                        className="spread-center-line"
                        style={{ left: leftW }}
                      />
                    )}

                    <div
                      className="spread-half"
                      style={{ width: rightW, height: sheetH }}
                    >
                      {slot.right ? (
                        <>
                          <PageThumbnail
                            page={slot.right}
                            thumbnailUrl={
                              slot.right.kind === 'source'
                                ? thumbnails[slot.right.sourcePageIndex]
                                : undefined
                            }
                            maxWidth={rightW}
                            maxHeight={sheetH}
                          />
                          {rightIdx !== undefined && (
                            <span className="spread-slot-tag">
                              P.{rightIdx + 1}
                            </span>
                          )}
                        </>
                      ) : (
                        <span
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          余白（白紙）
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
