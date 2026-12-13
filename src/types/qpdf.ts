export interface QpdfExtendedFS {
  mkdir: (path: string) => void
  readFile: (path: string) => Uint8Array
  writeFile: (path: string, data: Uint8Array) => void
  unlink: (path: string) => void
  stat: (path: string) => unknown
}

export interface QpdfWorkerInstance {
  callMain: (args: string[]) => number
  FS: QpdfExtendedFS
}

export interface DecryptRequest {
  id: number
  type: 'decrypt'
  pdfBytes: ArrayBuffer
  wasmUrl: string
  password?: string
}

export interface EncryptionInfo {
  wasEncrypted: boolean
  summary: string[]
}

export type DecryptErrorCode =
  | 'PASSWORD_REQUIRED'
  | 'INVALID_PASSWORD'
  | 'QPDF_ERROR'

export type DecryptResponse =
  | {
      id: number
      ok: true
      pdfBytes: ArrayBuffer
      encryption: EncryptionInfo
      warnings: string[]
    }
  | {
      id: number
      ok: false
      errorCode: DecryptErrorCode
      message: string
    }
