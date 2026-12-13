export type RotationAngle = 0 | 90 | 180 | 270

export type BlankPaperStyle = 'blank' | 'grid' | 'ruled'

export type PaperSizePreset =
  | 'match'
  | 'a4-portrait'
  | 'a4-landscape'
  | 'b5-portrait'
  | 'b5-landscape'

export interface SourcePageItem {
  id: string
  kind: 'source'
  sourcePageIndex: number
  baseWidth: number
  baseHeight: number
  inherentRotation: RotationAngle
  userRotation: RotationAngle
}

export interface BlankPageItem {
  id: string
  kind: 'blank'
  style: BlankPaperStyle
  baseWidth: number
  baseHeight: number
  userRotation: RotationAngle
}

export type EditorPage = SourcePageItem | BlankPageItem

export type BindingDirection = 'ltr' | 'rtl'

export type LayoutMode = 'single' | 'spread'

export type SinglePageHandling = 'keep-single' | 'pad-blank'

export interface ExportSettings {
  layoutMode: LayoutMode
  binding: BindingDirection
  separateCover: boolean
  singlePageHandling: SinglePageHandling
  drawCenterLine: boolean
  outputFileName: string
}

export interface SpreadSlot {
  id: string
  left: EditorPage | null
  right: EditorPage | null
  isSinglePage: boolean
  label: string
}
