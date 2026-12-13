import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import pdfjsWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

export interface ThumbnailRenderHandle {
  cancel: () => void
  done: Promise<void>
}

export function renderPdfThumbnails(
  pdfBytes: Uint8Array,
  onThumbnail: (pageIndex: number, dataUrl: string) => void,
  onError?: (err: Error) => void,
): ThumbnailRenderHandle {
  let cancelled = false

  const done = (async () => {
    const cMapUrl = new URL('vendor/pdfjs/cmaps/', document.baseURI).href
    const standardFontDataUrl = new URL(
      'vendor/pdfjs/standard_fonts/',
      document.baseURI,
    ).href

    const loadingTask = pdfjsLib.getDocument({
      data: pdfBytes.slice(),
      cMapUrl,
      cMapPacked: true,
      standardFontDataUrl,
      useSystemFonts: true,
    })

    const pdfDoc = await loadingTask.promise
    try {
      const targetWidth = 340
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        if (cancelled) break
        const page = await pdfDoc.getPage(i)
        if (cancelled) {
          page.cleanup()
          break
        }
        const baseViewport = page.getViewport({ scale: 1 })
        const scale = Math.min(2, targetWidth / Math.max(1, baseViewport.width))
        const viewport = page.getViewport({ scale })

        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.floor(viewport.width))
        canvas.height = Math.max(1, Math.floor(viewport.height))
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await page.render({
            canvas,
            canvasContext: ctx,
            viewport,
          }).promise
          if (!cancelled) {
            onThumbnail(i - 1, canvas.toDataURL('image/jpeg', 0.86))
          }
        }
        page.cleanup()
      }
    } finally {
      await pdfDoc.cleanup()
      await loadingTask.destroy()
    }
  })().catch((err) => {
    if (!cancelled && onError) {
      onError(err instanceof Error ? err : new Error(String(err)))
    }
  })

  return {
    cancel: () => {
      cancelled = true
    },
    done,
  }
}
