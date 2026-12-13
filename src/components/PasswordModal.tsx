import { useState, type FormEvent } from 'react'
import { KeyRound } from 'lucide-react'

interface PasswordModalProps {
  fileName: string
  errorMessage?: string
  isSubmitting: boolean
  onSubmit: (password: string) => void
  onCancel: () => void
}

export function PasswordModal({
  fileName,
  errorMessage,
  isSubmitting,
  onSubmit,
  onCancel,
}: PasswordModalProps) {
  const [password, setPassword] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!password) return
    onSubmit(password)
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <form className="modal-card" onSubmit={handleSubmit}>
        <h3>
          <KeyRound size={20} />
          閲覧パスワードの入力
        </h3>
        <p style={{ margin: 0, fontSize: '0.88rem' }}>
          <strong>{fileName}</strong> を開くためのパスワードを入力してください。
        </p>
        {errorMessage && <div className="error-box">{errorMessage}</div>}
        <input
          type="password"
          className="text-input"
          placeholder="PDFパスワード"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          disabled={isSubmitting}
        />
        <div className="modal-actions">
          <button
            type="button"
            className="btn"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            キャンセル
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!password || isSubmitting}
          >
            {isSubmitting ? '解除中…' : '開く'}
          </button>
        </div>
      </form>
    </div>
  )
}
