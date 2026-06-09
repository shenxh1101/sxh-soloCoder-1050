import * as fs from 'fs'
import * as path from 'path'
import type {
  ImageAsset,
  Folder,
  Tag,
  DuplicateGroup,
  RecentItem,
  FilterOptions,
  AppSettings
} from '../src/types'

interface DatabaseData {
  assets: ImageAsset[]
  folders: Folder[]
  tags: Tag[]
  duplicateGroups: DuplicateGroup[]
  recentItems: RecentItem[]
  settings: AppSettings
}

const defaultSettings: AppSettings = {
  thumbnailSize: 'medium',
  thumbnailQuality: 80,
  autoImport: false,
  defaultExportFormat: 'png',
  theme: 'dark'
}

export class Database {
  private dataPath: string
  private data: DatabaseData

  constructor(appDataPath: string) {
    this.dataPath = path.join(appDataPath, 'database.json')
    this.data = {
      assets: [],
      folders: [],
      tags: [],
      duplicateGroups: [],
      recentItems: [],
      settings: defaultSettings
    }
  }

  init() {
    this.load()
  }

  private load() {
    try {
      if (fs.existsSync(this.dataPath)) {
        const raw = fs.readFileSync(this.dataPath, 'utf-8')
        this.data = JSON.parse(raw)
      } else {
        this.data = {
          assets: [],
          folders: [],
          tags: [],
          duplicateGroups: [],
          recentItems: [],
          settings: defaultSettings
        }
        this.save()
      }
    } catch (error) {
        console.error('加载数据库失败:', error)
        this.data = {
          assets: [],
          folders: [],
          tags: [],
          duplicateGroups: [],
          recentItems: [],
          settings: defaultSettings
        }
      }
  }

  private save() {
    try {
      const dir = path.dirname(this.dataPath)
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
      }
      fs.writeFileSync(this.dataPath, JSON.stringify(this.data, null, 2))
    } catch (error) {
      console.error('保存数据库失败:', error)
    }
  }

  addAsset(asset: ImageAsset) {
    const existing = this.data.assets.find(a => a.filePath === asset.filePath)
    if (existing) {
      return existing
    }
    this.data.assets.push(asset)
    this.save()
    return asset
  }

  getAsset(id: string): ImageAsset | null {
    return this.data.assets.find(a => a.id === id) || null
  }

  getAllAssets(): ImageAsset[] {
    return [...this.data.assets]
  }

  getAssets(filter: FilterOptions): ImageAsset[] {
    let result = [...this.data.assets]

    if (filter.search) {
      const search = filter.search.toLowerCase()
      result = result.filter(a =>
        a.fileName.toLowerCase().includes(search)
      )
    }

    if (filter.tags && filter.tags.length > 0) {
      result = result.filter(a =>
        filter.tags.some(t => a.tags.includes(t))
      )
    }

    if (filter.colors && filter.colors.length > 0) {
      result = result.filter(a =>
        a.dominantColors.some(c =>
          filter.colors.some(fc => this.colorDistance(c, fc) < 50)
        )
      )
    }

    if (filter.minWidth !== null) {
      result = result.filter(a => a.width >= filter.minWidth!)
    }

    if (filter.maxWidth !== null) {
      result = result.filter(a => a.width <= filter.maxWidth!)
    }

    if (filter.minHeight !== null) {
      result = result.filter(a => a.height >= filter.minHeight!)
    }

    if (filter.maxHeight !== null) {
      result = result.filter(a => a.height <= filter.maxHeight!)
    }

    if (filter.format) {
      result = result.filter(a => a.format.toLowerCase() === filter.format!.toLowerCase())
    }

    if (filter.isFavorite !== null) {
      result = result.filter(a => a.isFavorite === filter.isFavorite)
    }

    if (filter.folderId) {
      result = result.filter(a => a.folderId === filter.folderId)
    }

    result.sort((a, b) => {
      let comparison = 0
      switch (filter.sortBy) {
        case 'name':
          comparison = a.fileName.localeCompare(b.fileName)
          break
        case 'date':
          comparison = a.importedAt - b.importedAt
          break
        case 'size':
          comparison = a.fileSize - b.fileSize
          break
        case 'dimensions':
          comparison = (a.width * a.height) - (b.width * b.height)
          break
      }
      return filter.sortOrder === 'asc' ? comparison : -comparison
    })

    return result
  }

  updateAsset(asset: ImageAsset) {
    const index = this.data.assets.findIndex(a => a.id === asset.id)
    if (index !== -1) {
      this.data.assets[index] = asset
      this.save()
    }
    return asset
  }

  toggleFavorite(id: string) {
    const asset = this.getAsset(id)
    if (asset) {
      asset.isFavorite = !asset.isFavorite
      this.save()
      return asset
    }
    return null
  }

  addTagsToAsset(assetId: string, tagIds: string[]) {
    const asset = this.getAsset(assetId)
    if (asset) {
      asset.tags = [...new Set([...asset.tags, ...tagIds])]
      this.save()
      return asset
    }
    return null
  }

  removeTagsFromAsset(assetId: string, tagIds: string[]) {
    const asset = this.getAsset(assetId)
    if (asset) {
      asset.tags = asset.tags.filter(t => !tagIds.includes(t))
      this.save()
      return asset
    }
    return null
  }

  deleteAssets(ids: string[]) {
    this.data.assets = this.data.assets.filter(a => !ids.includes(a.id))
    this.data.recentItems = this.data.recentItems.filter(r => !ids.includes(r.assetId))
    this.save()
  }

  updateLastUsed(id: string) {
    const existingIndex = this.data.recentItems.findIndex(r => r.assetId === id)
    if (existingIndex !== -1) {
      this.data.recentItems.splice(existingIndex, 1)
    }
    this.data.recentItems.unshift({ assetId: id, accessedAt: Date.now() })
    this.data.recentItems = this.data.recentItems.slice(0, 100)
    this.save()

    const asset = this.getAsset(id)
    if (asset) {
      asset.lastUsedAt = Date.now()
      this.save()
    }
  }

  addFolder(folder: Folder) {
    this.data.folders.push(folder)
    this.save()
    return folder
  }

  getFolders(): Folder[] {
    return [...this.data.folders]
  }

  deleteFolder(folderId: string, deleteAssets: boolean = false) {
    if (deleteAssets) {
      const assetIds = this.data.assets.filter(a => a.folderId === folderId).map(a => a.id)
      this.deleteAssets(assetIds)
    } else {
      this.data.assets.forEach(a => {
        if (a.folderId === folderId) {
          a.folderId = null
        }
      })
    }
    this.data.folders = this.data.folders.filter(f => f.id !== folderId)
    this.save()
  }

  addTag(tag: Tag) {
    this.data.tags.push(tag)
    this.save()
    return tag
  }

  getTags(): Tag[] {
    return [...this.data.tags].sort((a, b) => a.order - b.order)
  }

  updateTag(tag: Tag) {
    const index = this.data.tags.findIndex(t => t.id === tag.id)
    if (index !== -1) {
      this.data.tags[index] = tag
      this.save()
    }
    return tag
  }

  deleteTag(tagId: string) {
    this.data.tags = this.data.tags.filter(t => t.id !== tagId)
    this.data.assets.forEach(a => {
      a.tags = a.tags.filter(t => t !== tagId)
    })
    this.save()
  }

  getRecent(limit: number = 20): RecentItem[] {
    return this.data.recentItems.slice(0, limit)
  }

  addDuplicateGroup(group: DuplicateGroup) {
    this.data.duplicateGroups.push(group)
    this.save()
    return group
  }

  getDuplicateGroups(): DuplicateGroup[] {
    return [...this.data.duplicateGroups]
  }

  getSettings(): AppSettings {
    return { ...this.data.settings }
  }

  updateSettings(settings: AppSettings) {
    this.data.settings = { ...settings }
    this.save()
    return this.data.settings
  }

  private colorDistance(c1: string, c2: string): number {
    const r1 = parseInt(c1.slice(1, 3), 16)
    const g1 = parseInt(c1.slice(3, 5), 16)
    const b1 = parseInt(c1.slice(5, 7), 16)
    const r2 = parseInt(c2.slice(1, 3), 16)
    const g2 = parseInt(c2.slice(3, 5), 16)
    const b2 = parseInt(c2.slice(5, 7), 16)
    return Math.sqrt(Math.pow(r1 - r2, 2) + Math.pow(g1 - g2, 2) + Math.pow(b1 - b2, 2))
  }
}
