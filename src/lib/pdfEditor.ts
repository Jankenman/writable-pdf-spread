import { PDFDocument, type PDFEmbeddedPage, type PDFPage, degrees, rgb } from 'pdf-lib'
import type {
  BlankPageItem,
  BlankPaperStyle,
  EditorPage,
  ExportSettings,
  PaperSizePreset,
  RotationAngle,
  SourcePageItem,
  SpreadSlot,
} from '../types/editor'

const PT_PER_MM = 72 / 25.4

export const PAPER_PRESETS: Record<
  Exclude<PaperSizePreset, 'match'>,
  { label: string; width: number; height: number }
> = {
  'a4-portrait': {
    label: 'A4 縦 (210×297mm)',
    width: 210 * PT_PER_MM,
    height: 297 * PT_PER_MM,
  },
  'a4-landscape': {
    label: 'A4 横 (297×210mm)',
    width: 297 * PT_PER_MM,
    height: 210 * PT_PER_MM,
  },
  'b5-portrait': {
    label: 'JIS B5 縦 (182×257mm)',
    width: 182 * PT_PER_MM,
    height: 257 * PT_PER_MM,
  },
  'b5-landscape': {
    label: 'JIS B5 横 (257×182mm)',
    width: 257 * PT_PER_MM,
    height: 182 * PT_PER_MM,
  },
}

let pageIdCounter = 1

export function nextPageId(prefix = 'page'): string {
  return `${prefix}-${pageIdCounter++}`
}

export function normalizeRotation(angle: number): RotationAngle {
  const normalized = ((angle % 360) + 360) % 360
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized
  }
  return 0
}

export function getTotalClockwiseRotation(page: EditorPage): RotationAngle {
  if (page.kind === 'source') {
    return normalizeRotation(page.inherentRotation + page.userRotation)
  }
  return page.userRotation
}

export function getEffectiveDimensions(page: EditorPage): {
  width: number
  height: number
} {
  const totalRot = getTotalClockwiseRotation(page)
  if (totalRot === 90 || totalRot === 270) {
    return { width: page.baseHeight, height: page.baseWidth }
  }
  return { width: page.baseWidth, height: page.baseHeight }
}

export function resolvePaperSize(
  preset: PaperSizePreset,
  referencePage?: EditorPage,
): { width: number; height: number } {
  if (preset === 'match') {
    if (referencePage) {
      return getEffectiveDimensions(referencePage)
    }
    return {
      width: PAPER_PRESETS['a4-portrait'].width,
      height: PAPER_PRESETS['a4-portrait'].height,
    }
  }
  const entry = PAPER_PRESETS[preset]
  return { width: entry.width, height: entry.height }
}

export function createBlankPage(
  style: BlankPaperStyle,
  preset: PaperSizePreset,
  referencePage?: EditorPage,
): BlankPageItem {
  const { width, height } = resolvePaperSize(preset, referencePage)
  return {
    id: nextPageId('blank'),
    kind: 'blank',
    style,
    baseWidth: width,
    baseHeight: height,
    userRotation: 0,
  }
}

export function insertBlankAfterEverySourcePage(
  pages: EditorPage[],
  style: BlankPaperStyle,
  preset: PaperSizePreset,
): EditorPage[] {
  const result: EditorPage[] = []
  for (let i = 0; i < pages.length; i++) {
    const current = pages[i]
    result.push(current)
    const next = pages[i + 1]
    if (current.kind === 'source' && (!next || next.kind !== 'blank')) {
      result.push(createBlankPage(style, preset, current))
    }
  }
  return result
}

export function computeSpreadSlots(
  pages: EditorPage[],
  settings: Pick<
    ExportSettings,
    'binding' | 'separateCover' | 'singlePageHandling'
  >,
): SpreadSlot[] {
  if (pages.length === 0) return []

  const slots: SpreadSlot[] = []
  let index = 0

  if (settings.separateCover) {
    const cover = pages[0]
    index = 1
    if (settings.singlePageHandling === 'keep-single') {
      slots.push({
        id: `slot-${cover.id}`,
        left: cover,
        right: null,
        isSinglePage: true,
        label: '表紙（単独）',
      })
    } else {
      slots.push({
        id: `slot-${cover.id}`,
        left: settings.binding === 'ltr' ? null : cover,
        right: settings.binding === 'ltr' ? cover : null,
        isSinglePage: false,
        label: '表紙（余白補完）',
      })
    }
  }

  let spreadNum = 1
  while (index < pages.length) {
    const first = pages[index]
    const second = pages[index + 1] ?? null
    index += 2

    if (!second) {
      if (settings.singlePageHandling === 'keep-single') {
        slots.push({
          id: `slot-${first.id}`,
          left: first,
          right: null,
          isSinglePage: true,
          label: `単独ページ`,
        })
      } else {
        slots.push({
          id: `slot-${first.id}`,
          left: settings.binding === 'ltr' ? first : null,
          right: settings.binding === 'ltr' ? null : first,
          isSinglePage: false,
          label: `見開き ${spreadNum++}`,
        })
      }
      continue
    }

    slots.push({
      id: `slot-${first.id}-${second.id}`,
      left: settings.binding === 'ltr' ? first : second,
      right: settings.binding === 'ltr' ? second : first,
      isSinglePage: false,
      label: `見開き ${spreadNum++}`,
    })
  }

  return slots
}

export async function inspectDecryptedPdf(
  pdfBytes: Uint8Array,
): Promise<{ pages: SourcePageItem[]; title?: string }> {
  const doc = await PDFDocument.load(pdfBytes)
  const pdfPages = doc.getPages()
  const pages: SourcePageItem[] = pdfPages.map((page, index) => {
    const { width, height } = page.getSize()
    const inherentRotation = normalizeRotation(page.getRotation().angle)
    return {
      id: nextPageId('src'),
      kind: 'source',
      sourcePageIndex: index,
      baseWidth: width,
      baseHeight: height,
      inherentRotation,
      userRotation: 0,
    }
  })
  return {
    pages,
    title: doc.getTitle(),
  }
}

export function drawBlankPagePattern(
  pdfPage: PDFPage,
  originX: number,
  originY: number,
  width: number,
  height: number,
  style: BlankPaperStyle,
  rotation: RotationAngle,
) {
  pdfPage.drawRectangle({
    x: originX,
    y: originY,
    width,
    height,
    color: rgb(1, 1, 1),
  })

  if (style === 'blank') return

  if (style === 'grid') {
    const step = 5 * PT_PER_MM
    const minMargin = 6 * PT_PER_MM
    const cols = Math.max(1, Math.floor((width - minMargin * 2) / step))
    const rows = Math.max(1, Math.floor((height - minMargin * 2) / step))
    const gridW = cols * step
    const gridH = rows * step
    const startX = originX + (width - gridW) / 2
    const startY = originY + (height - gridH) / 2
    const minorColor = rgb(0.84, 0.87, 0.91)
    const majorColor = rgb(0.73, 0.78, 0.85)

    for (let c = 0; c <= cols; c++) {
      const x = startX + c * step
      const isMajor = c % 5 === 0
      pdfPage.drawLine({
        start: { x, y: startY },
        end: { x, y: startY + gridH },
        thickness: isMajor ? 0.6 : 0.35,
        color: isMajor ? majorColor : minorColor,
      })
    }

    for (let r = 0; r <= rows; r++) {
      const y = startY + r * step
      const isMajor = r % 5 === 0
      pdfPage.drawLine({
        start: { x: startX, y },
        end: { x: startX + gridW, y },
        thickness: isMajor ? 0.6 : 0.35,
        color: isMajor ? majorColor : minorColor,
      })
    }
    return
  }

  if (style === 'ruled') {
    const lineGap = 7 * PT_PER_MM
    const marginX = 10 * PT_PER_MM
    const marginY = 12 * PT_PER_MM
    const lineColor = rgb(0.78, 0.83, 0.89)
    const isVertical = rotation === 90 || rotation === 270

    if (!isVertical) {
      const usableH = height - marginY * 2
      const count = Math.max(1, Math.floor(usableH / lineGap))
      const topY = originY + height - marginY
      for (let i = 0; i <= count; i++) {
        const y = topY - i * lineGap
        pdfPage.drawLine({
          start: { x: originX + marginX, y },
          end: { x: originX + width - marginX, y },
          thickness: i === 0 ? 0.65 : 0.4,
          color: lineColor,
        })
      }
    } else {
      const usableW = width - marginX * 2
      const count = Math.max(1, Math.floor(usableW / lineGap))
      const rightX = originX + width - marginX
      for (let i = 0; i <= count; i++) {
        const x = rightX - i * lineGap
        pdfPage.drawLine({
          start: { x, y: originY + marginY },
          end: { x, y: originY + height - marginY },
          thickness: i === 0 ? 0.65 : 0.4,
          color: lineColor,
        })
      }
    }
  }
}

function drawEmbeddedWithClockwiseRotation(
  targetPage: PDFPage,
  embedded: PDFEmbeddedPage,
  slotX: number,
  slotY: number,
  totalCwRotation: RotationAngle,
) {
  const w = embedded.width
  const h = embedded.height

  switch (totalCwRotation) {
    case 0:
      targetPage.drawPage(embedded, {
        x: slotX,
        y: slotY,
        rotate: degrees(0),
      })
      break
    case 90:
      targetPage.drawPage(embedded, {
        x: slotX,
        y: slotY + w,
        rotate: degrees(-90),
      })
      break
    case 180:
      targetPage.drawPage(embedded, {
        x: slotX + w,
        y: slotY + h,
        rotate: degrees(-180),
      })
      break
    case 270:
      targetPage.drawPage(embedded, {
        x: slotX + h,
        y: slotY,
        rotate: degrees(-270),
      })
      break
  }
}

export interface BuildPdfResult {
  bytes: Uint8Array
  pageCount: number
}

export async function buildOutputPdf(
  decryptedPdfBytes: Uint8Array,
  pages: EditorPage[],
  settings: ExportSettings,
): Promise<BuildPdfResult> {
  if (pages.length === 0) {
    throw new Error('出力するページが1ページもありません。')
  }

  const srcDoc = await PDFDocument.load(decryptedPdfBytes)
  const outDoc = await PDFDocument.create()

  const title = srcDoc.getTitle()
  if (title) {
    outDoc.setTitle(title)
  }

  const copySinglePage = async (item: EditorPage) => {
    if (item.kind === 'source') {
      const [copied] = await outDoc.copyPages(srcDoc, [item.sourcePageIndex])
      if (item.userRotation !== 0) {
        copied.setRotation(degrees(getTotalClockwiseRotation(item)))
      }
      outDoc.addPage(copied)
    } else {
      const dim = getEffectiveDimensions(item)
      const blankPage = outDoc.addPage([dim.width, dim.height])
      drawBlankPagePattern(
        blankPage,
        0,
        0,
        dim.width,
        dim.height,
        item.style,
        item.userRotation,
      )
    }
  }

  if (settings.layoutMode === 'single') {
    for (const item of pages) {
      await copySinglePage(item)
    }
    return {
      bytes: await outDoc.save(),
      pageCount: outDoc.getPageCount(),
    }
  }

  // Spread mode
  const embeddedCache = new Map<number, PDFEmbeddedPage | null>()
  const getEmbedded = async (sourcePageIndex: number) => {
    if (embeddedCache.has(sourcePageIndex)) {
      return embeddedCache.get(sourcePageIndex) ?? null
    }
    const srcPage = srcDoc.getPage(sourcePageIndex)
    if (!srcPage.node.Contents()) {
      embeddedCache.set(sourcePageIndex, null)
      return null
    }
    const embedded = await outDoc.embedPage(srcPage)
    embeddedCache.set(sourcePageIndex, embedded)
    return embedded
  }

  const slots = computeSpreadSlots(pages, settings)

  for (const slot of slots) {
    if (slot.isSinglePage) {
      const solo = slot.left ?? slot.right
      if (solo) {
        await copySinglePage(solo)
      }
      continue
    }

    const leftItem = slot.left
    const rightItem = slot.right

    if (!leftItem && !rightItem) continue

    const leftDim = leftItem
      ? getEffectiveDimensions(leftItem)
      : getEffectiveDimensions(rightItem!)
    const rightDim = rightItem
      ? getEffectiveDimensions(rightItem)
      : getEffectiveDimensions(leftItem!)

    const spreadW = leftDim.width + rightDim.width
    const spreadH = Math.max(leftDim.height, rightDim.height)

    const outPage = outDoc.addPage([spreadW, spreadH])
    outPage.drawRectangle({
      x: 0,
      y: 0,
      width: spreadW,
      height: spreadH,
      color: rgb(1, 1, 1),
    })

    const renderSlotHalf = async (
      item: EditorPage | null,
      slotX: number,
      dim: { width: number; height: number },
    ) => {
      if (!item) return
      const slotY = (spreadH - dim.height) / 2
      if (item.kind === 'source') {
        const embedded = await getEmbedded(item.sourcePageIndex)
        if (embedded) {
          drawEmbeddedWithClockwiseRotation(
            outPage,
            embedded,
            slotX,
            slotY,
            getTotalClockwiseRotation(item),
          )
        }
      } else {
        drawBlankPagePattern(
          outPage,
          slotX,
          slotY,
          dim.width,
          dim.height,
          item.style,
          item.userRotation,
        )
      }
    }

    await renderSlotHalf(leftItem, 0, leftDim)
    await renderSlotHalf(rightItem, leftDim.width, rightDim)

    if (settings.drawCenterLine) {
      outPage.drawLine({
        start: { x: leftDim.width, y: 0 },
        end: { x: leftDim.width, y: spreadH },
        thickness: 0.75,
        color: rgb(0.8, 0.84, 0.89),
        dashArray: [4, 4],
      })
    }
  }

  return {
    bytes: await outDoc.save(),
    pageCount: outDoc.getPageCount(),
  }
}
