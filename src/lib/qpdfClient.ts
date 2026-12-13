import type {
  DecryptErrorCode,
  DecryptRequest,
  DecryptResponse,
  EncryptionInfo,
} from '../types/qpdf'

export class QpdfClientError extends Error {
  readonly code: DecryptErrorCode

  constructor(code: DecryptErrorCode, message: string) {
    super(message)
    this.name = 'QpdfClientError'
    this.code = code
  }
}

export interface DecryptResult {
  pdfBytes: Uint8Array
  encryption: EncryptionInfo
  warnings: string[]
}

let workerInstance: Worker | null = null
let requestId = 1
const pending = new Map<
  number,
  {
    resolve: (res: DecryptResult) => void
    reject: (err: QpdfClientError) => void
  }
>()

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(
      new URL('../workers/qpdf.worker.ts', import.meta.url),
      { type: 'module' },
    )
    workerInstance.onmessage = (event: MessageEvent<DecryptResponse>) => {
      const res = event.data
      const entry = pending.get(res.id)
      if (!entry) return
      pending.delete(res.id)

      if (res.ok) {
        entry.resolve({
          pdfBytes: new Uint8Array(res.pdfBytes),
          encryption: res.encryption,
          warnings: res.warnings,
        })
      } else {
        entry.reject(new QpdfClientError(res.errorCode, res.message))
      }
    }
    workerInstance.onerror = (event) => {
      const err = new QpdfClientError(
        'QPDF_ERROR',
        event.message || 'PDF処理ワーカーで予期しないエラーが発生しました。',
      )
      for (const [, entry] of pending) {
        entry.reject(err)
      }
      pending.clear()
      workerInstance?.terminate()
      workerInstance = null
    }
  }
  return workerInstance
}

export function decryptPdfInBrowser(
  pdfBytes: Uint8Array,
  password?: string,
): Promise<DecryptResult> {
  const worker = getWorker()
  const id = requestId++
  const wasmUrl = new URL('vendor/qpdf.wasm', document.baseURI).href
  const bufferCopy = pdfBytes.slice().buffer

  return new Promise<DecryptResult>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    const req: DecryptRequest = {
      id,
      type: 'decrypt',
      pdfBytes: bufferCopy,
      wasmUrl,
      password,
    }
    worker.postMessage(req, [bufferCopy])
  })
}
