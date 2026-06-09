import * as fs from 'fs'
import * as path from 'path'
import * as crypto from 'crypto'
import sharp from 'sharp'
import type { Stats } from 'fs'
import type {
  ImageAsset,
  BatchRenameOptions,
  BatchCompressOptions,
  BatchConvertOptions,
  ExportOptions
} from '../src/types'

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff', '.svg']

interface ImageInfo {
  width: number
  height: number
  format: string
  mimeType: string
}

interface RenameResult {
  oldPath: string
  newPath: string | null
  success: boolean
  error?: string
}

interface ProcessResult {
  sourcePath: string
  outputPath: string
  success: boolean
  error?: string
  originalSize?: number
  compressedSize?: number
}

interface DuplicateGroup {
  images: string[]
  similarity: number
}

export async function importFolder(
  folderPath: string,
  thumbnailDir: string,
  processImage: (imagePath: string, stats: Stats) => Promise<ImageAsset | null>
): Promise<{ images: ImageAsset[]; count: number }> {
  const images: ImageAsset[] = []
  let count = 0

  async function processDirectory(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)

      if (entry.isDirectory()) {
        await processDirectory(fullPath)
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase()
        if (IMAGE_EXTENSIONS.includes(ext)) {
          try {
            const stats = fs.statSync(fullPath)
            const result = await processImage(fullPath, stats)
            if (result) {
              images.push(result)
              count++
            }
          } catch (error) {
            console.error(`处理图片失败 ${fullPath}:`, error)
          }
        }
      }
    }
  }

  await processDirectory(folderPath)
  return { images, count }
}

export async function getImageInfo(imagePath: string): Promise<ImageInfo> {
  const metadata = await sharp(imagePath).metadata()
  const ext = path.extname(imagePath).toLowerCase().slice(1)

  const mimeTypes: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    bmp: 'image/bmp',
    tiff: 'image/tiff',
    svg: 'image/svg+xml'
  }

  return {
    width: metadata.width || 0,
    height: metadata.height || 0,
    format: metadata.format || ext,
    mimeType: mimeTypes[ext] || 'image/octet-stream'
  }
}

export async function generateThumbnail(imagePath: string, thumbnailDir: string, size: number = 300): Promise<string> {
  const hash = crypto.createHash('md5').update(imagePath).digest('hex')
  const thumbnailPath = path.join(thumbnailDir, `${hash}.webp`)

  if (fs.existsSync(thumbnailPath)) {
    return thumbnailPath
  }

  if (!fs.existsSync(thumbnailDir)) {
    fs.mkdirSync(thumbnailDir, { recursive: true })
  }

  await sharp(imagePath)
    .resize(size, size, {
      fit: 'inside',
      withoutEnlargement: true
    })
    .webp({ quality: 80 })
    .toFile(thumbnailPath)

  return thumbnailPath
}

export async function getDominantColors(imagePath: string, colorCount: number = 5): Promise<string[]> {
  try {
    const { data, info } = await sharp(imagePath)
      .resize(100, 100, { fit: 'inside' })
      .raw()
      .toBuffer({ resolveWithObject: true })

    const colorMap = new Map<string, number>()

    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]

      const bucketR = Math.round(r / 32) * 32
      const bucketG = Math.round(g / 32) * 32
      const bucketB = Math.round(b / 32) * 32

      const key = `${bucketR},${bucketG},${bucketB}`
      colorMap.set(key, (colorMap.get(key) || 0) + 1)
    }

    const sortedColors = Array.from(colorMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, colorCount)

    return sortedColors.map(([color]) => {
      const [r, g, b] = color.split(',').map(Number)
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
    })
  } catch {
    return ['#808080']
  }
}

export async function computeDHash(imagePath: string, hashSize: number = 8): Promise<string> {
  const { data, info } = await sharp(imagePath)
    .resize(hashSize + 1, hashSize, { fit: 'fill' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const pixels: number[] = []
  for (let i = 0; i < data.length; i += info.channels) {
    pixels.push(data[i])
  }

  let hash = ''
  for (let row = 0; row < hashSize; row++) {
    for (let col = 0; col < hashSize; col++) {
      const left = pixels[row * (hashSize + 1) + col]
      const right = pixels[row * (hashSize + 1) + col + 1]
      hash += left < right ? '1' : '0'
    }
  }

  let hex = ''
  for (let i = 0; i < hash.length; i += 4) {
    const chunk = hash.slice(i, i + 4)
    hex += parseInt(chunk, 2).toString(16)
  }

  return hex
}

export function hammingDistance(hash1: string, hash2: string): number {
  let distance = 0
  const b1 = BigInt('0x' + hash1)
  const b2 = BigInt('0x' + hash2)
  let xor = b1 ^ b2

  while (xor !== 0n) {
    distance++
    xor &= xor - 1n
  }

  return distance
}

export async function findDuplicateImages(
  assets: ImageAsset[],
  threshold: number = 10
): Promise<DuplicateGroup[]> {
  const groups: DuplicateGroup[] = []
  const processed = new Set<string>()

  for (let i = 0; i < assets.length; i++) {
    if (processed.has(assets[i].id)) continue

    const group: string[] = [assets[i].id]
    processed.add(assets[i].id)
    let maxDistance = 0

    for (let j = i + 1; j < assets.length; j++) {
      if (processed.has(assets[j].id)) continue

      const distance = hammingDistance(assets[i].dhash, assets[j].dhash)
      if (distance <= threshold) {
        group.push(assets[j].id)
        processed.add(assets[j].id)
        maxDistance = Math.max(maxDistance, distance)
      }
    }

    if (group.length > 1) {
      groups.push({
        images: group,
        similarity: Math.round((1 - maxDistance / 64) * 100)
      })
    }
  }

  return groups
}

export async function batchRename(
  assets: ImageAsset[],
  options: BatchRenameOptions
): Promise<RenameResult[]> {
  const results: RenameResult[] = []
  let index = options.startIndex

  for (const asset of assets) {
    const dir = path.dirname(asset.filePath)
    const ext = path.extname(asset.filePath)
    const originalName = path.basename(asset.filePath, ext)

    let newName = ''
    if (options.keepOriginalName) {
      newName = `${options.prefix}${originalName}${options.suffix}${ext}`
    } else {
      const paddedIndex = String(index).padStart(options.padding, '0')
      newName = `${options.prefix}${paddedIndex}${options.suffix}${ext}`
    }

    const newPath = path.join(dir, newName)

    try {
      if (newPath !== asset.filePath) {
        if (fs.existsSync(newPath)) {
          results.push({
            oldPath: asset.filePath,
            newPath: null,
            success: false,
            error: '文件已存在'
          })
        } else {
          fs.renameSync(asset.filePath, newPath)
          results.push({
            oldPath: asset.filePath,
            newPath,
            success: true
          })
        }
      } else {
        results.push({
          oldPath: asset.filePath,
          newPath: newPath,
          success: true
        })
      }
    } catch (error: any) {
      results.push({
        oldPath: asset.filePath,
        newPath: null,
        success: false,
        error: error.message
      })
    }

    index++
  }

  return results
}

export async function batchCompress(
  assets: ImageAsset[],
  options: BatchCompressOptions
): Promise<ProcessResult[]> {
  const results: ProcessResult[] = []

  if (!fs.existsSync(options.outputFolder)) {
    fs.mkdirSync(options.outputFolder, { recursive: true })
  }

  for (const asset of assets) {
    const ext = path.extname(asset.filePath).toLowerCase()
    const baseName = path.basename(asset.filePath, ext)
    const outputExt = options.format ? `.${options.format}` : ext
    const outputPath = path.join(options.outputFolder, `${baseName}${outputExt}`)

    try {
      let pipeline = sharp(asset.filePath)

      if (options.maxWidth || options.maxHeight) {
        pipeline = pipeline.resize(options.maxWidth || null, options.maxHeight || null, {
          fit: 'inside',
          withoutEnlargement: true
        })
      }

      if (options.format === 'jpg' || options.format === 'jpeg') {
        pipeline = pipeline.jpeg({ quality: options.quality })
      } else if (options.format === 'png') {
        pipeline = pipeline.png({ quality: options.quality })
      } else if (options.format === 'webp') {
        pipeline = pipeline.webp({ quality: options.quality })
      }

      await pipeline.toFile(outputPath)

      const originalSize = fs.statSync(asset.filePath).size
      const compressedSize = fs.statSync(outputPath).size

      results.push({
        sourcePath: asset.filePath,
        outputPath,
        success: true,
        originalSize,
        compressedSize
      })
    } catch (error: any) {
      results.push({
        sourcePath: asset.filePath,
        outputPath,
        success: false,
        error: error.message
      })
    }
  }

  return results
}

export async function batchConvertFormat(
  assets: ImageAsset[],
  options: BatchConvertOptions
): Promise<ProcessResult[]> {
  const results: ProcessResult[] = []

  if (!fs.existsSync(options.outputFolder)) {
    fs.mkdirSync(options.outputFolder, { recursive: true })
  }

  for (const asset of assets) {
    const baseName = path.basename(asset.filePath, path.extname(asset.filePath))
    const outputExt = `.${options.format}`
    const outputPath = path.join(options.outputFolder, `${baseName}${outputExt}`)

    try {
      let pipeline = sharp(asset.filePath)

      if (options.format === 'jpg' || options.format === 'jpeg') {
        pipeline = pipeline.jpeg({ quality: options.quality })
      } else if (options.format === 'png') {
        pipeline = pipeline.png({ quality: options.quality })
      } else if (options.format === 'webp') {
        pipeline = pipeline.webp({ quality: options.quality })
      } else if (options.format === 'gif') {
        pipeline = pipeline.gif()
      } else if (options.format === 'tiff') {
        pipeline = pipeline.tiff({ quality: options.quality })
      }

      await pipeline.toFile(outputPath)

      results.push({
        sourcePath: asset.filePath,
        outputPath,
        success: true
      })
    } catch (error: any) {
      results.push({
        sourcePath: asset.filePath,
        outputPath,
        success: false,
        error: error.message
      })
    }
  }

  return results
}

export async function deleteFiles(filePaths: string[]): Promise<void> {
  for (const filePath of filePaths) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
      }
    } catch (error) {
      console.error(`删除文件失败 ${filePath}:`, error)
    }
  }
}

export async function exportAssets(
  assets: ImageAsset[],
  options: ExportOptions
): Promise<{ success: boolean; outputPath: string; count: number; errors: string[] }> {
  const errors: string[] = []
  let count = 0

  if (!fs.existsSync(options.outputFolder)) {
    fs.mkdirSync(options.outputFolder, { recursive: true })
  }

  if (options.includeMetadata) {
    const metadata = {
      exportedAt: new Date().toISOString(),
      assetCount: assets.length,
      assets: assets.map(a => ({
        fileName: a.fileName,
        originalPath: a.filePath,
        width: a.width,
        height: a.height,
        tags: a.tags,
        exportedSize: a.fileSize
      }))
    }
    fs.writeFileSync(
      path.join(options.outputFolder, 'metadata.json'),
      JSON.stringify(metadata, null, 2)
    )
  }

  for (const asset of assets) {
    const outputPath = path.join(options.outputFolder, asset.fileName)

    try {
      if (options.compress) {
        const ext = path.extname(asset.filePath).toLowerCase().slice(1)
        let pipeline = sharp(asset.filePath)

        if (ext === 'jpg' || ext === 'jpeg') {
          pipeline = pipeline.jpeg({ quality: options.quality })
        } else if (ext === 'png') {
          pipeline = pipeline.png({ quality: options.quality })
        } else if (ext === 'webp') {
          pipeline = pipeline.webp({ quality: options.quality })
        }

        await pipeline.toFile(outputPath)
      } else {
        fs.copyFileSync(asset.filePath, outputPath)
      }
      count++
    } catch (error: any) {
      errors.push(`${asset.fileName}: ${error.message}`)
    }
  }

  return {
    success: errors.length === 0,
    outputPath: options.outputFolder,
    count,
    errors
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}
