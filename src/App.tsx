import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  Columns2,
  FilePlus2,
  FolderOpen,
  LayoutGrid,
  LockOpen,
  ShieldCheck,
  Undo2,
} from 'lucide-react'
import type {
  BlankPaperStyle,
  EditorPage,
  ExportSettings,
  PaperSizePreset,
} from './types/editor'
import type { EncryptionInfo } from './types/qpdf'
import { decryptPdfInBrowser, QpdfClientError } from './lib/qpdfClient'
import {
  buildOutputPdf,
  createBlankPage,
  insertBlankAfterEverySourcePage,
  inspectDecryptedPdf,
  normalizeRotation,
  PAPER_PRESETS,
} from './lib/pdfEditor'
import { renderPdfThumbnails, type ThumbnailRenderHandle } from './lib/pdfThumbnails'
import { createSampleExamPdf } from './lib/samplePdf'
import { DropZone } from './components/DropZone'
import { PasswordModal } from './components/PasswordModal'
import { SinglePageGrid } from './components/SinglePageGrid'
import { SpreadPreview } from './components/SpreadPreview'
import { SettingsSidebar } from './components/SettingsSidebar'

type ViewTab = 'pages' | 'spread'

interface PendingPasswordState {
  fileName: string
  rawBytes: Uint8Array
  errorMessage?: string
}

interface ExportResultState {
  url: string
  fileName: string
  byteLength: number
  outputPageCount: number
  bytes: Uint8Array
}

function buildDefaultFileName(originalName: string, mode: 'single' | 'spread') {
  const stem = originalName.replace(/\.pdf$/i, '') || 'document'
  return mode === 'spread' ? `${stem}_spread.pdf` : `${stem}_writable.pdf`
}

export default function App() {
  const [fileName, setFileName] = useState<string | null>(null)
  const [decryptedBytes, setDecryptedBytes] = useState<Uint8Array | null>(null)
  const [encryptionInfo, setEncryptionInfo] = useState<EncryptionInfo | null>(
    null,
  )
  const [pages, setPages] = useState<EditorPage[]>([])
  const [history, setHistory] = useState<EditorPage[][]>([])
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({})

  const [isLoadingFile, setIsLoadingFile] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pendingPassword, setPendingPassword] =
    useState<PendingPasswordState | null>(null)

  const [activeTab, setActiveTab] = useState<ViewTab>('pages')
  const [blankStyle, setBlankStyle] = useState<BlankPaperStyle>('grid')
  const [blankSizePreset, setBlankSizePreset] =
    useState<PaperSizePreset>('match')

  const [settings, setSettings] = useState<ExportSettings>({
    layoutMode: 'spread',
    binding: 'ltr',
    separateCover: true,
    singlePageHandling: 'keep-single',
    drawCenterLine: true,
    outputFileName: 'past_exam_spread.pdf',
  })

  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exportResult, setExportResult] = useState<ExportResultState | null>(null)

  const thumbJobRef = useRef<ThumbnailRenderHandle | null>(null)

  useEffect(() => {
    return () => {
      thumbJobRef.current?.cancel()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (exportResult?.url) {
        URL.revokeObjectURL(exportResult.url)
      }
    }
  }, [exportResult])

  const clearExportResult = () => {
    setExportError(null)
    setExportResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url)
      return null
    })
  }

  const updatePagesWithHistory = (updater: (prev: EditorPage[]) => EditorPage[]) => {
    clearExportResult()
    setPages((prev) => {
      const next = updater(prev)
      setHistory((h) => [...h.slice(-29), prev])
      return next
    })
  }

  const handleUndo = () => {
    clearExportResult()
    setHistory((h) => {
      if (h.length === 0) return h
      const previous = h[h.length - 1]
      setPages(previous)
      return h.slice(0, -1)
    })
  }

  const processPdfBytes = async (
    name: string,
    rawBytes: Uint8Array,
    password?: string,
  ) => {
    setIsLoadingFile(true)
    setLoadError(null)
    clearExportResult()

    try {
      const result = await decryptPdfInBrowser(rawBytes, password)
      const inspected = await inspectDecryptedPdf(result.pdfBytes)

      thumbJobRef.current?.cancel()
      setThumbnails({})
      setPendingPassword(null)
      setFileName(name)
      setDecryptedBytes(result.pdfBytes)
      setEncryptionInfo(result.encryption)
      setPages(inspected.pages)
      setHistory([])
      setActiveTab('pages')
      setSettings((prev) => ({
        ...prev,
        outputFileName: buildDefaultFileName(name, prev.layoutMode),
      }))

      thumbJobRef.current = renderPdfThumbnails(
        result.pdfBytes,
        (pageIndex, dataUrl) => {
          setThumbnails((prev) => ({ ...prev, [pageIndex]: dataUrl }))
        },
      )
    } catch (err) {
      if (
        err instanceof QpdfClientError &&
        (err.code === 'PASSWORD_REQUIRED' || err.code === 'INVALID_PASSWORD')
      ) {
        setPendingPassword({
          fileName: name,
          rawBytes,
          errorMessage:
            err.code === 'INVALID_PASSWORD' ? err.message : undefined,
        })
      } else {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'PDFの読み込み中にエラーが発生しました。',
        )
      }
    } finally {
      setIsLoadingFile(false)
    }
  }

  const handleFileSelect = async (file: File) => {
    if (
      file.type !== 'application/pdf' &&
      !file.name.toLowerCase().endsWith('.pdf')
    ) {
      setLoadError('PDFファイル（.pdf）を選択してください。')
      return
    }
    const buffer = await file.arrayBuffer()
    await processPdfBytes(file.name, new Uint8Array(buffer))
  }

  const handleLoadSample = async () => {
    setIsLoadingFile(true)
    try {
      const sampleBytes = await createSampleExamPdf()
      await processPdfBytes('sample_past_exam.pdf', sampleBytes)
    } finally {
      setIsLoadingFile(false)
    }
  }

  const handleResetDocument = () => {
    thumbJobRef.current?.cancel()
    clearExportResult()
    setFileName(null)
    setDecryptedBytes(null)
    setEncryptionInfo(null)
    setPages([])
    setHistory([])
    setThumbnails({})
    setLoadError(null)
  }

  const handleMovePage = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= pages.length ||
      toIndex >= pages.length
    ) {
      return
    }
    updatePagesWithHistory((prev) => {
      const next = [...prev]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return next
    })
  }

  const handleRotatePage = (index: number) => {
    updatePagesWithHistory((prev) =>
      prev.map((page, i) =>
        i === index
          ? { ...page, userRotation: normalizeRotation(page.userRotation + 90) }
          : page,
      ),
    )
  }

  const handleDeletePage = (index: number) => {
    if (pages.length <= 1) return
    updatePagesWithHistory((prev) => prev.filter((_, i) => i !== index))
  }

  const handleInsertBlankAt = (insertIndex: number) => {
    updatePagesWithHistory((prev) => {
      const reference =
        prev[Math.max(0, insertIndex - 1)] ?? prev[insertIndex] ?? prev[0]
      const blank = createBlankPage(blankStyle, blankSizePreset, reference)
      const next = [...prev]
      next.splice(insertIndex, 0, blank)
      return next
    })
  }

  const handleInsertBlankEverywhere = () => {
    updatePagesWithHistory((prev) =>
      insertBlankAfterEverySourcePage(prev, blankStyle, blankSizePreset),
    )
  }

  const handleChangeBlankStyle = (index: number, style: BlankPaperStyle) => {
    updatePagesWithHistory((prev) =>
      prev.map((page, i) =>
        i === index && page.kind === 'blank' ? { ...page, style } : page,
      ),
    )
  }

  const handleSettingsChange = (next: ExportSettings) => {
    clearExportResult()
    setSettings((prev) => {
      if (prev.layoutMode !== next.layoutMode && fileName) {
        const expectedPrevDefault = buildDefaultFileName(
          fileName,
          prev.layoutMode,
        )
        if (next.outputFileName === expectedPrevDefault) {
          return {
            ...next,
            outputFileName: buildDefaultFileName(fileName, next.layoutMode),
          }
        }
      }
      return next
    })
  }

  const handleExport = async () => {
    if (!decryptedBytes || pages.length === 0) return
    setIsExporting(true)
    clearExportResult()

    try {
      const { bytes: outBytes, pageCount } = await buildOutputPdf(
        decryptedBytes,
        pages,
        settings,
      )
      const safeName = settings.outputFileName.trim().toLowerCase().endsWith('.pdf')
        ? settings.outputFileName.trim()
        : `${settings.outputFileName.trim() || 'output'}.pdf`

      const blob = new Blob([new Uint8Array(outBytes)], {
        type: 'application/pdf',
      })
      const url = URL.createObjectURL(blob)

      setExportResult({
        url,
        fileName: safeName,
        byteLength: outBytes.byteLength,
        outputPageCount: pageCount,
        bytes: outBytes,
      })
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'PDFの生成に失敗しました。',
      )
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-icon">
              <BookOpen size={20} />
            </div>
            <div>
              <h1 className="brand-title">過去問PDF 書き込み変換・見開きエディタ</h1>
              <p className="brand-subtitle">
                iPadでの演習向けに制限解除・白紙挿入・原寸見開き編集をブラウザ内で完結
              </p>
            </div>
          </div>

          <div className="header-actions">
            <span className="privacy-pill">
              <ShieldCheck size={15} />
              完全クライアント処理（送信なし）
            </span>
            {decryptedBytes && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleResetDocument}
              >
                <FolderOpen size={15} />
                別のPDFを開く
              </button>
            )}
          </div>
        </div>
      </header>

      {!decryptedBytes ? (
        <DropZone
          isLoading={isLoadingFile}
          errorMessage={loadError}
          onSelectFile={(f) => void handleFileSelect(f)}
          onLoadSample={() => void handleLoadSample()}
        />
      ) : (
        <main className="workspace">
          <section className="editor-column">
            <div
              className={`status-banner ${
                encryptionInfo?.wasEncrypted ? 'decrypted' : ''
              }`}
            >
              <div className="status-banner-left">
                {encryptionInfo?.wasEncrypted ? (
                  <LockOpen size={20} color="#059669" />
                ) : (
                  <CheckCircle2 size={20} color="#2563eb" />
                )}
                <div>
                  <div className="status-banner-title">{fileName}</div>
                  <div className="status-banner-sub">
                    {encryptionInfo?.wasEncrypted
                      ? '書き込み・編集制限を検出して解除しました（テキスト選択・ベクター画質維持）'
                      : '制限のないPDFとして読み込みました（そのまま編集・見開き化できます）'}
                  </div>
                </div>
              </div>
              <span className="page-badge">{pages.length} ページ</span>
            </div>

            <div className="toolbar">
              <div className="segmented" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pages'}
                  className={activeTab === 'pages' ? 'active' : ''}
                  onClick={() => setActiveTab('pages')}
                >
                  <LayoutGrid size={15} />
                  ページ編集 ({pages.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'spread'}
                  className={activeTab === 'spread' ? 'active' : ''}
                  onClick={() => setActiveTab('spread')}
                >
                  <Columns2 size={15} />
                  見開きプレビュー
                </button>
              </div>

              <div className="toolbar-group">
                <select
                  aria-label="挿入する用紙の種類"
                  className="select-input"
                  value={blankStyle}
                  onChange={(e) =>
                    setBlankStyle(e.target.value as BlankPaperStyle)
                  }
                >
                  <option value="grid">5mm方眼</option>
                  <option value="ruled">7mm罫線</option>
                  <option value="blank">無地（白紙）</option>
                </select>

                <select
                  aria-label="挿入する用紙のサイズ"
                  className="select-input"
                  value={blankSizePreset}
                  onChange={(e) =>
                    setBlankSizePreset(e.target.value as PaperSizePreset)
                  }
                >
                  <option value="match">隣接ページと同サイズ</option>
                  {Object.entries(PAPER_PRESETS).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={handleInsertBlankEverywhere}
                  title="すべての元問題ページの後ろに1枚ずつメモ用紙を挿入します"
                >
                  <FilePlus2 size={15} />
                  各ページ後に一括挿入
                </button>

                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={history.length === 0}
                  onClick={handleUndo}
                >
                  <Undo2 size={15} />
                  元に戻す
                </button>
              </div>
            </div>

            {activeTab === 'pages' ? (
              <SinglePageGrid
                pages={pages}
                thumbnails={thumbnails}
                onMove={handleMovePage}
                onRotate={handleRotatePage}
                onDelete={handleDeletePage}
                onInsertBlank={handleInsertBlankAt}
                onChangeBlankStyle={handleChangeBlankStyle}
              />
            ) : (
              <SpreadPreview
                pages={pages}
                thumbnails={thumbnails}
                settings={settings}
                onInsertBlankAt={handleInsertBlankAt}
              />
            )}
          </section>

          <SettingsSidebar
            pages={pages}
            settings={settings}
            isExporting={isExporting}
            exportError={exportError}
            exportResult={exportResult}
            onChange={handleSettingsChange}
            onExport={() => void handleExport()}
          />
        </main>
      )}

      {pendingPassword && (
        <PasswordModal
          fileName={pendingPassword.fileName}
          errorMessage={pendingPassword.errorMessage}
          isSubmitting={isLoadingFile}
          onSubmit={(pw) =>
            void processPdfBytes(
              pendingPassword.fileName,
              pendingPassword.rawBytes,
              pw,
            )
          }
          onCancel={() => setPendingPassword(null)}
        />
      )}
    </>
  )
}
