export interface ImageAsset {
  id: string
  filePath: string
  fileName: string
  fileSize: number
  width: number
  height: number
  format: string
  mimeType: string
  thumbnailPath: string
  dominantColors: string[]
  dhash: string
  tags: string[]
  isFavorite: boolean
  createdAt: number
  updatedAt: number
  lastUsedAt: number | null
  importedAt: number
  folderId: string | null
}

export interface Folder {
  id: string
  path: string
  name: string
  importedAt: number
  imageCount: number
}

export interface Tag {
  id: string
  name: string
  parentId: string | null
  color: string
  createdAt: number
  order: number
}

export interface DuplicateGroup {
  id: string
  images: string[]
  similarity: number
  createdAt: number
}

export interface RecentItem {
  assetId: string
  accessedAt: number
}

export interface AppSettings {
  thumbnailSize: 'small' | 'medium' | 'large'
  thumbnailQuality: number
  autoImport: boolean
  defaultExportFormat: string
  theme: 'light' | 'dark' | 'system'
}

export interface FilterOptions {
  search: string
  tags: string[]
  colors: string[]
  minWidth: number | null
  maxWidth: number | null
  minHeight: number | null
  maxHeight: number | null
  format: string | null
  isFavorite: boolean | null
  folderId: string | null
  sortBy: 'name' | 'date' | 'size' | 'dimensions'
  sortOrder: 'asc' | 'desc'
}

export interface BatchRenameOptions {
  prefix: string
  startIndex: number
  padding: number
  suffix: string
  keepOriginalName: boolean
}

export interface BatchCompressOptions {
  quality: number
  maxWidth: number | null
  maxHeight: number | null
  format: string
  outputFolder: string
}

export interface BatchConvertOptions {
  format: string
  quality: number
  outputFolder: string
}

export interface ExportOptions {
  outputFolder: string
  includeMetadata: boolean
  compress: boolean
  quality: number
}

export interface ColorHistogram {
  r: number[]
  g: number[]
  b: number[]
}
