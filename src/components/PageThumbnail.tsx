import type { BlankPageItem, EditorPage } from '../types/editor'
import { getEffectiveDimensions } from '../lib/pdfEditor'

interface PageThumbnailProps {
  page: EditorPage
  thumbnailUrl?: string
  maxWidth: number
  maxHeight: number
}

function BlankPaperPreview({
  page,
  widthPx,
  heightPx,
}: {
  page: BlankPageItem
  widthPx: number
  heightPx: number
}) {
  const isVerticalRuled =
    page.style === 'ruled' &&
    (page.userRotation === 90 || page.userRotation === 270)

  return (
    <svg
      width={widthPx}
      height={heightPx}
      viewBox="0 0 100 141"
      preserveAspectRatio="none"
      style={{ display: 'block', background: '#ffffff' }}
      aria-label={
        page.style === 'grid'
          ? '方眼ページ'
          : page.style === 'ruled'
            ? '罫線ページ'
            : '無地白紙ページ'
      }
    >
      {page.style === 'grid' && (
        <defs>
          <pattern
            id={`grid-${page.id}`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 6 0 L 0 0 0 6"
              fill="none"
              stroke="#d6dce6"
              strokeWidth="0.55"
            />
          </pattern>
        </defs>
      )}
      {page.style === 'grid' && (
        <rect
          x="5"
          y="5"
          width="90"
          height="131"
          fill={`url(#grid-${page.id})`}
        />
      )}
      {page.style === 'ruled' &&
        !isVerticalRuled &&
        Array.from({ length: 14 }, (_, idx) => {
          const y = 12 + idx * 9
          return (
            <line
              key={idx}
              x1="7"
              y1={y}
              x2="93"
              y2={y}
              stroke="#cbd5e1"
              strokeWidth={idx === 0 ? 0.9 : 0.6}
            />
          )
        })}
      {page.style === 'ruled' &&
        isVerticalRuled &&
        Array.from({ length: 10 }, (_, idx) => {
          const x = 9 + idx * 9
          return (
            <line
              key={idx}
              x1={x}
              y1="8"
              x2={x}
              y2="133"
              stroke="#cbd5e1"
              strokeWidth={idx === 9 ? 0.9 : 0.6}
            />
          )
        })}
    </svg>
  )
}

export function PageThumbnail({
  page,
  thumbnailUrl,
  maxWidth,
  maxHeight,
}: PageThumbnailProps) {
  const { width, height } = getEffectiveDimensions(page)
  const scale = Math.min(maxWidth / Math.max(1, width), maxHeight / Math.max(1, height))
  const displayW = Math.max(24, Math.round(width * scale))
  const displayH = Math.max(24, Math.round(height * scale))

  if (page.kind === 'blank') {
    return (
      <div
        className="thumb-paper"
        style={{ width: displayW, height: displayH }}
      >
        <BlankPaperPreview
          page={page}
          widthPx={displayW}
          heightPx={displayH}
        />
      </div>
    )
  }

  // For source pages, userRotation rotates around the image center
  const rot = page.userRotation
  const swapDims = rot === 90 || rot === 270
  const unrotatedW = swapDims ? displayH : displayW
  const unrotatedH = swapDims ? displayW : displayH

  return (
    <div
      className="thumb-paper"
      style={{
        width: displayW,
        height: displayH,
        position: 'relative',
      }}
    >
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={`ページ ${page.sourcePageIndex + 1}`}
          draggable={false}
          style={{
            width: unrotatedW,
            height: unrotatedH,
            maxWidth: 'none',
            maxHeight: 'none',
            transform: rot === 0 ? undefined : `rotate(${rot}deg)`,
            objectFit: 'contain',
          }}
        />
      ) : (
        <span className="thumb-loading">読込中…</span>
      )}
    </div>
  )
}
