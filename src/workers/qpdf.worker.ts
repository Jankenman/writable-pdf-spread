import createModule from '@neslinesli93/qpdf-wasm'
import type {
  DecryptRequest,
  DecryptResponse,
  EncryptionInfo,
  QpdfWorkerInstance,
} from '../types/qpdf'

let qpdfPromise: Promise<QpdfWorkerInstance> | null = null
let capturedStdout: string[] = []
let capturedStderr: string[] = []

const originalLog = console.log.bind(console)
const originalError = console.error.bind(console)

// qpdf.js binds console.log and console.error when createModule runs
console.log = (...args: unknown[]) => {
  capturedStdout.push(args.map(String).join(' '))
}
console.error = (...args: unknown[]) => {
  capturedStderr.push(args.map(String).join(' '))
}

async function getQpdf(wasmUrl: string): Promise<QpdfWorkerInstance> {
  if (!qpdfPromise) {
    qpdfPromise = (
      createModule({
        locateFile: () => wasmUrl,
      }) as unknown as Promise<QpdfWorkerInstance>
    ).catch((err) => {
      qpdfPromise = null
      throw err
    })
  }
  return qpdfPromise
}

function fileExists(qpdf: QpdfWorkerInstance, filePath: string): boolean {
  try {
    qpdf.FS.stat(filePath)
    return true
  } catch {
    return false
  }
}

function safeUnlink(qpdf: QpdfWorkerInstance, filePath: string) {
  try {
    if (fileExists(qpdf, filePath)) {
      qpdf.FS.unlink(filePath)
    }
  } catch {
    // ignore cleanup error
  }
}

function clearLogs() {
  capturedStdout = []
  capturedStderr = []
}

function isPasswordError(lines: string[]): boolean {
  const joined = lines.join('\n').toLowerCase()
  return (
    joined.includes('invalid password') ||
    joined.includes('incorrect password')
  )
}

function parseEncryptionInfo(lines: string[]): EncryptionInfo {
  const joined = lines.join('\n')
  if (joined.includes('File is not encrypted')) {
    return {
      wasEncrypted: false,
      summary: ['暗号化・書き込み制限なし'],
    }
  }
  const summary = lines
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  return {
    wasEncrypted: true,
    summary,
  }
}

self.onmessage = async (event: MessageEvent<DecryptRequest>) => {
  const req = event.data
  if (req.type !== 'decrypt') return

  const inputPath = '/input.pdf'
  const outputPath = '/output.pdf'
  let qpdf: QpdfWorkerInstance | null = null

  try {
    qpdf = await getQpdf(req.wasmUrl)
    const inputBytes = new Uint8Array(req.pdfBytes)
    qpdf.FS.writeFile(inputPath, inputBytes)

    clearLogs()
    const infoArgs = [
      '--show-encryption',
      ...(req.password ? [`--password=${req.password}`] : []),
      '--',
      inputPath,
    ]
    const infoRc = qpdf.callMain(infoArgs)
    const infoStdout = [...capturedStdout]
    const infoStderr = [...capturedStderr]

    if (infoRc === 2) {
      if (isPasswordError(infoStderr)) {
        const res: DecryptResponse = {
          id: req.id,
          ok: false,
          errorCode: req.password ? 'INVALID_PASSWORD' : 'PASSWORD_REQUIRED',
          message: req.password
            ? 'パスワードが正しくありません。'
            : 'このPDFには閲覧パスワードが設定されています。',
        }
        self.postMessage(res)
        return
      }
      const res: DecryptResponse = {
        id: req.id,
        ok: false,
        errorCode: 'QPDF_ERROR',
        message: infoStderr.join('\n') || 'PDFの解析に失敗しました。',
      }
      self.postMessage(res)
      return
    }

    const encryption = parseEncryptionInfo(infoStdout)

    if (!encryption.wasEncrypted) {
      const copy = new Uint8Array(inputBytes)
      const res: DecryptResponse = {
        id: req.id,
        ok: true,
        pdfBytes: copy.buffer,
        encryption,
        warnings: infoStderr,
      }
      self.postMessage(res, { transfer: [copy.buffer] })
      return
    }

    clearLogs()
    const decryptArgs = [
      '--decrypt',
      ...(req.password ? [`--password=${req.password}`] : []),
      '--',
      inputPath,
      outputPath,
    ]
    const rc = qpdf.callMain(decryptArgs)
    const decryptStderr = [...capturedStderr]

    if ((rc === 0 || rc === 3) && fileExists(qpdf, outputPath)) {
      const outRaw = qpdf.FS.readFile(outputPath)
      const outCopy = new Uint8Array(outRaw.byteLength)
      outCopy.set(outRaw)

      const res: DecryptResponse = {
        id: req.id,
        ok: true,
        pdfBytes: outCopy.buffer,
        encryption,
        warnings: decryptStderr,
      }
      self.postMessage(res, { transfer: [outCopy.buffer] })
      return
    }

    if (isPasswordError(decryptStderr)) {
      const res: DecryptResponse = {
        id: req.id,
        ok: false,
        errorCode: req.password ? 'INVALID_PASSWORD' : 'PASSWORD_REQUIRED',
        message: req.password
          ? 'パスワードが正しくありません。'
          : 'このPDFには閲覧パスワードが設定されています。',
      }
      self.postMessage(res)
      return
    }

    const res: DecryptResponse = {
      id: req.id,
      ok: false,
      errorCode: 'QPDF_ERROR',
      message: decryptStderr.join('\n') || 'PDFの制限解除に失敗しました。',
    }
    self.postMessage(res)
  } catch (err) {
    originalError('qpdf worker error:', err)
    const res: DecryptResponse = {
      id: req.id,
      ok: false,
      errorCode: 'QPDF_ERROR',
      message:
        err instanceof Error
          ? err.message
          : 'WASMモジュールの実行中にエラーが発生しました。',
    }
    self.postMessage(res)
  } finally {
    if (qpdf) {
      safeUnlink(qpdf, inputPath)
      safeUnlink(qpdf, outputPath)
    }
    void originalLog
  }
}
