import {
  CheckCircle2,
  Download,
  FileOutput,
  Share2,
  SlidersHorizontal,
} from 'lucide-react'
import type { EditorPage, ExportSettings } from '../types/editor'
import { computeSpreadSlots } from '../lib/pdfEditor'

interface ExportResultInfo {
  url: string
  fileName: string
  byteLength: number
  outputPageCount: number
  bytes: Uint8Array
}

interface SettingsSidebarProps {
  pages: EditorPage[]
  settings: ExportSettings
  isExporting: boolean
  exportError: string | null
  exportResult: ExportResultInfo | null
  onChange: (next: ExportSettings) => void
  onExport: () => void
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function SettingsSidebar({
  pages,
  settings,
  isExporting,
  exportError,
  exportResult,
  onChange,
  onExport,
}: SettingsSidebarProps) {
  const outputPageCount =
    settings.layoutMode === 'single'
      ? pages.length
      : computeSpreadSlots(pages, settings).length

  const blankCount = pages.filter((p) => p.kind === 'blank').length

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'

  const handleShare = async () => {
    if (!exportResult) return
    const copy = new Uint8Array(exportResult.bytes)
    const file = new File([copy], exportResult.fileName, {
      type: 'application/pdf',
    })
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: exportResult.fileName,
      })
    }
  }

  return (
    <aside className="sidebar-card">
      <h2 className="sidebar-title">
        <SlidersHorizontal size={18} />
        書き出し設定
      </h2>

      <div className="setting-group">
        <span className="setting-label">レイアウト形式</span>
        <div className="radio-grid">
          <button
            type="button"
            className={`radio-tile ${settings.layoutMode === 'spread' ? 'selected' : ''}`}
            onClick={() => onChange({ ...settings, layoutMode: 'spread' })}
          >
            <strong>見開き (2画面)</strong>
            <span>原寸で横に2枚並べる</span>
          </button>
          <button
            type="button"
            className={`radio-tile ${settings.layoutMode === 'single' ? 'selected' : ''}`}
            onClick={() => onChange({ ...settings, layoutMode: 'single' })}
          >
            <strong>単ページ</strong>
            <span>1枚ずつそのまま出力</span>
          </button>
        </div>
      </div>

      {settings.layoutMode === 'spread' && (
        <>
          <div className="setting-group">
            <span className="setting-label">綴じ方向（ページ並び）</span>
            <div className="radio-grid">
              <button
                type="button"
                className={`radio-tile ${settings.binding === 'ltr' ? 'selected' : ''}`}
                onClick={() => onChange({ ...settings, binding: 'ltr' })}
              >
                <strong>左綴じ（横書き）</strong>
                <span>左に先頭・右に次</span>
              </button>
              <button
                type="button"
                className={`radio-tile ${settings.binding === 'rtl' ? 'selected' : ''}`}
                onClick={() => onChange({ ...settings, binding: 'rtl' })}
              >
                <strong>右綴じ（縦書き）</strong>
                <span>右に先頭・左に次</span>
              </button>
            </div>
          </div>

          <div className="setting-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.separateCover}
                onChange={(e) =>
                  onChange({ ...settings, separateCover: e.target.checked })
                }
              />
              <span>
                1ページ目（表紙）を単独にする
                <span className="checkbox-hint">
                  2ページ目以降を左右ペアの見開きにします
                </span>
              </span>
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.drawCenterLine}
                onChange={(e) =>
                  onChange({ ...settings, drawCenterLine: e.target.checked })
                }
              />
              <span>
                見開きの中央に区切り線（点線）を入れる
              </span>
            </label>
          </div>

          <div className="setting-group">
            <span className="setting-label">単独ページ（表紙・最終奇数ページ）</span>
            <div className="radio-grid">
              <button
                type="button"
                className={`radio-tile ${settings.singlePageHandling === 'keep-single' ? 'selected' : ''}`}
                onClick={() =>
                  onChange({ ...settings, singlePageHandling: 'keep-single' })
                }
              >
                <strong>単ページ幅のまま</strong>
                <span>単独ページは原寸1枚</span>
              </button>
              <button
                type="button"
                className={`radio-tile ${settings.singlePageHandling === 'pad-blank' ? 'selected' : ''}`}
                onClick={() =>
                  onChange({ ...settings, singlePageHandling: 'pad-blank' })
                }
              >
                <strong>見開き幅に揃える</strong>
                <span>反対側を白紙で補完</span>
              </button>
            </div>
          </div>
        </>
      )}

      <div className="setting-group">
        <label className="setting-label" htmlFor="output-filename">
          出力ファイル名
        </label>
        <input
          id="output-filename"
          type="text"
          className="text-input"
          value={settings.outputFileName}
          onChange={(e) =>
            onChange({ ...settings, outputFileName: e.target.value })
          }
        />
      </div>

      <div className="summary-box">
        <div className="summary-row">
          <span>編集ページ数</span>
          <strong>
            {pages.length} ページ（うち挿入 {blankCount}）
          </strong>
        </div>
        <div className="summary-row">
          <span>書き出し後のPDF</span>
          <strong>{outputPageCount} ページ</strong>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary"
        style={{ width: '100%', minHeight: 44 }}
        disabled={isExporting || pages.length === 0}
        onClick={onExport}
      >
        <FileOutput size={18} />
        {isExporting ? 'PDFを生成中…' : '書き込み可能PDFを作成'}
      </button>

      {exportError && <div className="error-box">{exportError}</div>}

      {exportResult && (
        <div className="export-result">
          <div className="export-result-title">
            <CheckCircle2 size={16} />
            変換完了（{exportResult.outputPageCount}ページ・
            {formatBytes(exportResult.byteLength)}）
          </div>
          <a
            className="btn btn-primary btn-sm"
            href={exportResult.url}
            download={exportResult.fileName}
            style={{ textDecoration: 'none' }}
          >
            <Download size={15} />
            PDFをダウンロード
          </a>
          {canShareFiles && (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => void handleShare()}
            >
              <Share2 size={15} />
              共有 / GoodNotes等へ送る
            </button>
          )}
        </div>
      )}
    </aside>
  )
}
