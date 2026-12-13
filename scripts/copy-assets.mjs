import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const publicVendorDir = path.join(rootDir, 'public', 'vendor')

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function copyDir(src, dest) {
  ensureDir(dest)
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

ensureDir(publicVendorDir)

// 1. Copy qpdf.wasm
const qpdfWasmSrc = path.join(
  rootDir,
  'node_modules',
  '@neslinesli93',
  'qpdf-wasm',
  'dist',
  'qpdf.wasm',
)
fs.copyFileSync(qpdfWasmSrc, path.join(publicVendorDir, 'qpdf.wasm'))

// 2. Copy pdfjs cmaps & standard_fonts for Japanese/CID PDFs
const pdfjsRoot = path.join(rootDir, 'node_modules', 'pdfjs-dist')
copyDir(path.join(pdfjsRoot, 'cmaps'), path.join(publicVendorDir, 'pdfjs', 'cmaps'))
copyDir(
  path.join(pdfjsRoot, 'standard_fonts'),
  path.join(publicVendorDir, 'pdfjs', 'standard_fonts'),
)

console.log('Static vendor assets synced to public/vendor')
