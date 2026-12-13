import { useRef, useState, type DragEvent } from 'react'
import {
  BookOpen,
  FilePlus2,
  FileUp,
  LockOpen,
  Sparkles,
} from 'lucide-react'

interface DropZoneProps {
  isLoading: boolean
  errorMessage: string | null
  onSelectFile: (file: File) => void
  onLoadSample: () => void
}

export function DropZone({
  isLoading,
  errorMessage,
  onSelectFile,
  onLoadSample,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      onSelectFile(file)
    }
  }

  return (
    <main className="landing-main">
      <div className="landing-container">
        <div
          className={`dropzone ${isDragging ? 'dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <div className="dropzone-icon">
            <FileUp size={30} />
          </div>
          <h2>過去問PDFをドロップ、または選択</h2>
          <p>
            書き込み制限をブラウザ内で解除し、白紙ページの挿入や見開きPDFへの変換を行います。
            <br />
            PDFが外部サーバーへ送信されることはありません。
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onSelectFile(file)
              e.target.value = ''
            }}
          />

          <div className="dropzone-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={isLoading}
              onClick={() => inputRef.current?.click()}
            >
              <FileUp size={17} />
              {isLoading ? 'PDFを解析中…' : 'PDFファイルを選択'}
            </button>
            <button
              type="button"
              className="btn btn-soft"
              disabled={isLoading}
              onClick={onLoadSample}
            >
              <Sparkles size={17} />
              サンプル過去問で試す
            </button>
          </div>

          {errorMessage && (
            <div className="error-box" style={{ marginTop: 18, textAlign: 'left' }}>
              {errorMessage}
            </div>
          )}
        </div>

        <div className="feature-grid">
          <div className="feature-card">
            <strong>
              <LockOpen size={16} color="#059669" />
              テキスト・画質そのまま解除
            </strong>
            <span>
              WASM版 qpdf により、文字選択や拡大しても綺麗なベクター画質を維持したまま書き込み制限を解除します。
            </span>
          </div>
          <div className="feature-card">
            <strong>
              <FilePlus2 size={16} color="#2563eb" />
              白紙・方眼・罫線ページ挿入
            </strong>
            <span>
              任意のページ前後に無地・5mm方眼・7mm罫線ページを挿入。全問題ページ後ろへの一括挿入も可能です。
            </span>
          </div>
          <div className="feature-card">
            <strong>
              <BookOpen size={16} color="#7c3aed" />
              iPad向け 原寸見開き編集
            </strong>
            <span>
              A4×2をA3横の原寸見開きに自動配置。左綴じ/右綴じや表紙単独設定に対応し、問題＋白紙メモ見開きが作れます。
            </span>
          </div>
        </div>
      </div>
    </main>
  )
}
