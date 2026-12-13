import { describe, expect, it } from 'vitest'
import { PDFDocument, degrees } from 'pdf-lib'
import createQpdfModule from '@neslinesli93/qpdf-wasm'
import path from 'node:path'
import {
  buildOutputPdf,
  computeSpreadSlots,
  createBlankPage,
  getEffectiveDimensions,
  insertBlankAfterEverySourcePage,
  inspectDecryptedPdf,
} from '../pdfEditor'
import type { EditorPage, ExportSettings } from '../../types/editor'

async function makeSamplePdfBytes(pageCount = 3): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.setTitle('Past Exam Test')
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([595, 842])
    page.drawText(`Question ${i + 1}`, { x: 50, y: 780 })
  }
  return doc.save()
}

describe('pdfEditor & qpdf decryption', () => {
  it('decrypts an AES-256 write-restricted PDF while preserving pages', async () => {
    const raw = await makeSamplePdfBytes(2)
    const wasmPath = path.resolve(
      process.cwd(),
      'node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm',
    )
    const qpdf = (await createQpdfModule({
      locateFile: () => wasmPath,
    })) as unknown as {
      callMain: (args: string[]) => number
      FS: {
        writeFile: (p: string, d: Uint8Array) => void
        readFile: (p: string) => Uint8Array
        stat: (p: string) => unknown
        unlink: (p: string) => void
      }
    }

    qpdf.FS.writeFile('/raw.pdf', raw)
    const encRc = qpdf.callMain([
      '--encrypt',
      '',
      'ownerSecret',
      '256',
      '--modify=none',
      '--annotate=n',
      '--',
      '/raw.pdf',
      '/restricted.pdf',
    ])
    expect(encRc).toBe(0)
    const restrictedBytes = qpdf.FS.readFile('/restricted.pdf')

    await expect(PDFDocument.load(restrictedBytes)).rejects.toThrow(/encrypted/i)

    qpdf.FS.writeFile('/in.pdf', restrictedBytes)
    const decRc = qpdf.callMain(['--decrypt', '--', '/in.pdf', '/out.pdf'])
    expect(decRc).toBe(0)
    expect(() => qpdf.FS.stat('/out.pdf')).not.toThrow()
    const decryptedBytes = new Uint8Array(qpdf.FS.readFile('/out.pdf'))
    qpdf.FS.unlink('/in.pdf')
    qpdf.FS.unlink('/out.pdf')
    expect(() => qpdf.FS.stat('/out.pdf')).toThrow()

    const inspected = await inspectDecryptedPdf(decryptedBytes)
    expect(inspected.pages).toHaveLength(2)
    expect(inspected.title).toBe('Past Exam Test')
  })

  it('computes LTR and RTL spread slots with cover & single page options', async () => {
    const bytes = await makeSamplePdfBytes(4)
    const { pages } = await inspectDecryptedPdf(bytes)

    const ltrCover = computeSpreadSlots(pages, {
      binding: 'ltr',
      separateCover: true,
      singlePageHandling: 'keep-single',
    })
    expect(ltrCover).toHaveLength(3)
    expect(ltrCover[0].isSinglePage).toBe(true)
    expect(ltrCover[0].left?.id).toBe(pages[0].id)
    expect(ltrCover[1].left?.id).toBe(pages[1].id)
    expect(ltrCover[1].right?.id).toBe(pages[2].id)
    expect(ltrCover[2].isSinglePage).toBe(true)
    expect(ltrCover[2].left?.id).toBe(pages[3].id)

    const rtlPad = computeSpreadSlots(pages, {
      binding: 'rtl',
      separateCover: true,
      singlePageHandling: 'pad-blank',
    })
    expect(rtlPad).toHaveLength(3)
    expect(rtlPad[0].isSinglePage).toBe(false)
    expect(rtlPad[0].left?.id).toBe(pages[0].id)
    expect(rtlPad[0].right).toBeNull()
    expect(rtlPad[1].left?.id).toBe(pages[2].id)
    expect(rtlPad[1].right?.id).toBe(pages[1].id)
    expect(rtlPad[2].left).toBeNull()
    expect(rtlPad[2].right?.id).toBe(pages[3].id)
  })

  it('inserts blank pages after every source page without duplicating existing blanks', async () => {
    const bytes = await makeSamplePdfBytes(2)
    const { pages } = await inspectDecryptedPdf(bytes)
    const once = insertBlankAfterEverySourcePage(pages, 'grid', 'match')
    expect(once.map((p) => p.kind)).toEqual(['source', 'blank', 'source', 'blank'])

    const twice = insertBlankAfterEverySourcePage(once, 'grid', 'match')
    expect(twice.map((p) => p.kind)).toEqual(['source', 'blank', 'source', 'blank'])
  })

  it('builds spread PDF with original dimensions doubled and blank/grid/ruled pages', async () => {
    const bytes = await makeSamplePdfBytes(3)
    const { pages } = await inspectDecryptedPdf(bytes)
    const grid = createBlankPage('grid', 'match', pages[1])
    const ruled = createBlankPage('ruled', 'a4-portrait')
    const edited: EditorPage[] = [pages[0], pages[1], grid, pages[2], ruled]

    const settings: ExportSettings = {
      layoutMode: 'spread',
      binding: 'ltr',
      separateCover: true,
      singlePageHandling: 'keep-single',
      drawCenterLine: true,
      outputFileName: 'out.pdf',
    }

    const { bytes: outBytes, pageCount } = await buildOutputPdf(bytes, edited, settings)
    expect(pageCount).toBe(3)
    const outDoc = await PDFDocument.load(outBytes)
    expect(outDoc.getPageCount()).toBe(3)

    // Cover stays single A4
    expect(outDoc.getPage(0).getSize()).toEqual({ width: 595, height: 842 })
    // Spread 1 (source + grid) is 2x width
    expect(outDoc.getPage(1).getSize()).toEqual({ width: 1190, height: 842 })
    // Spread 2 (source + ruled A4)
    const s2 = outDoc.getPage(2).getSize()
    expect(s2.width).toBeCloseTo(595 + (210 * 72) / 25.4, 1)
    expect(s2.height).toBeCloseTo(842, 0)
  })

  it('handles inherent and user rotation in spread and single modes', async () => {
    const doc = await PDFDocument.create()
    const p = doc.addPage([500, 800])
    p.setRotation(degrees(90))
    const bytes = await doc.save()

    const { pages } = await inspectDecryptedPdf(bytes)
    expect(getEffectiveDimensions(pages[0])).toEqual({ width: 800, height: 500 })

    const rotatedUser: EditorPage[] = [{ ...pages[0], userRotation: 90 }]
    expect(getEffectiveDimensions(rotatedUser[0])).toEqual({ width: 500, height: 800 })

    const { bytes: singleOut } = await buildOutputPdf(bytes, rotatedUser, {
      layoutMode: 'single',
      binding: 'ltr',
      separateCover: false,
      singlePageHandling: 'keep-single',
      drawCenterLine: false,
      outputFileName: 'rot.pdf',
    })
    const loadedSingle = await PDFDocument.load(singleOut)
    expect(loadedSingle.getPage(0).getRotation().angle).toBe(180)

    const { bytes: spreadOut } = await buildOutputPdf(
      bytes,
      [rotatedUser[0], createBlankPage('blank', 'match', rotatedUser[0])],
      {
        layoutMode: 'spread',
        binding: 'ltr',
        separateCover: false,
        singlePageHandling: 'keep-single',
        drawCenterLine: false,
        outputFileName: 'rot-spread.pdf',
      },
    )
    const loadedSpread = await PDFDocument.load(spreadOut)
    expect(loadedSpread.getPage(0).getSize()).toEqual({ width: 1000, height: 800 })
  })
})
