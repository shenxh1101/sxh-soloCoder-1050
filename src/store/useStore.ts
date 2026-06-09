import { create } from 'zustand'
import type {
  ImageAsset,
  Folder,
  Tag,
  DuplicateGroup,
  RecentItem,
  FilterOptions,
  AppSettings
} from '../types'

declare global {
  interface Window {
    electronAPI: {
      folder: {
        select: () => Promise<string | null>
        import: (path: string) => Promise<{ success: boolean; folder?: Folder; images?: ImageAsset[]; count?: number; error?: string }>
      }
      assets: {
        get: (filter: FilterOptions) => Promise<ImageAsset[]>
        getById: (id: string) => Promise<ImageAsset | null>
        update: (asset: ImageAsset) => Promise<ImageAsset>
        toggleFavorite: (id: string) => Promise<ImageAsset | null>
        addTags: (assetId: string, tagIds: string[]) => Promise<ImageAsset | null>
        removeTags: (assetId: string, tagIds: string[]) => Promise<ImageAsset | null>
        delete: (ids: string[], deleteFromDisk?: boolean) => Promise<void>
      }
      folders: {
        get: () => Promise<Folder[]>
        delete: (folderId: string, deleteAssets?: boolean) => Promise<void>
      }
      tags: {
        get: () => Promise<Tag[]>
        add: (name: string, parentId: string | null, color: string) => Promise<Tag>
        update: (tag: Tag) => Promise<Tag>
        delete: (tagId: string) => Promise<void>
      }
      recent: {
        get: (limit?: number) => Promise<RecentItem[]>
      }
      batch: {
        rename: (assetIds: string[], options: any) => Promise<any[]>
        compress: (assetIds: string[], options: any) => Promise<any[]>
        convert: (assetIds: string[], options: any) => Promise<any[]>
      }
      duplicates: {
        find: (threshold?: number) => Promise<DuplicateGroup[]>
        getGroups: () => Promise<DuplicateGroup[]>
      }
      export: {
        assets: (assetIds: string[], options: any) => Promise<any>
      }
      settings: {
        get: () => Promise<AppSettings>
        update: (settings: AppSettings) => Promise<AppSettings>
      }
      file: {
        open: (filePath: string) => Promise<boolean>
        showInFolder: (filePath: string) => Promise<boolean>
      }
      dialog: {
        save: (defaultPath: string) => Promise<string | null>
      }
      app: {
        notify: (title: string, body: string) => Promise<void>
      }
    }
  }
}

interface Toast {
  id: string
  message: string
  type: 'success' | 'error' | 'info'
}

interface AppState {
  assets: ImageAsset[]
  folders: Folder[]
  tags: Tag[]
  recentItems: RecentItem[]
  duplicateGroups: DuplicateGroup[]
  selectedAssetIds: string[]
  previewAssetId: string | null
  activeView: 'library' | 'batch' | 'duplicates'
  isImporting: boolean
  isLoading: boolean
  importProgress: number
  toasts: Toast[]
  filter: FilterOptions
  settings: AppSettings
  showBatchPanel: boolean
  showDuplicatesPanel: boolean

  loadData: () => Promise<void>
  loadFolders: () => Promise<void>
  loadTags: () => Promise<void>
  loadRecent: () => Promise<void>
  loadSettings: () => Promise<void>

  importFolder: (path: string) => Promise<boolean>
  refreshAssets: () => Promise<void>

  selectAsset: (id: string, multi?: boolean) => void
  selectAllAssets: () => void
  clearSelection: () => void
  setPreviewAsset: (id: string | null) => void
  setActiveView: (view: 'library' | 'batch' | 'duplicates') => void
  toggleFavorite: (id: string) => Promise<void>
  addTagsToAssets: (assetIds: string[], tagIds: string[]) => Promise<void>
  removeTagsFromAssets: (assetIds: string[], tagIds: string[]) => Promise<void>
  deleteAssets: (ids: string[], deleteFromDisk?: boolean) => Promise<void>

  addTag: (name: string, parentId: string | null, color: string) => Promise<void>
  updateTag: (tag: Tag) => Promise<void>
  deleteTag: (tagId: string) => Promise<void>

  updateFilter: (filter: Partial<FilterOptions>) => void
  resetFilter: () => void

  findDuplicates: (threshold?: number) => Promise<void>
  loadDuplicateGroups: () => Promise<void>

  showToast: (message: string, type?: 'success' | 'error' | 'info') => void
  dismissToast: (id: string) => void

  setShowBatchPanel: (show: boolean) => void
  setShowDuplicatesPanel: (show: boolean) => void
}

const defaultFilter: FilterOptions = {
  search: '',
  tags: [],
  colors: [],
  minWidth: null,
  maxWidth: null,
  minHeight: null,
  maxHeight: null,
  format: null,
  isFavorite: null,
  folderId: null,
  sortBy: 'date',
  sortOrder: 'desc'
}

const defaultSettings: AppSettings = {
  thumbnailSize: 'medium',
  thumbnailQuality: 80,
  autoImport: false,
  defaultExportFormat: 'png',
  theme: 'dark'
}

const isElectron = () => typeof window !== 'undefined' && window.electronAPI

const mockFolder: Folder = {
  id: 'mock-folder',
  path: '/mock/path',
  name: '示例文件夹',
  imageCount: 0,
  importedAt: Date.now()
}

export const useStore = create<AppState>((set, get) => ({
  assets: [],
  folders: [],
  tags: [],
  recentItems: [],
  duplicateGroups: [],
  selectedAssetIds: [],
  previewAssetId: null,
  activeView: 'library',
  isImporting: false,
  isLoading: false,
  importProgress: 0,
  toasts: [],
  filter: defaultFilter,
  settings: defaultSettings,
  showBatchPanel: false,
  showDuplicatesPanel: false,

  loadData: async () => {
    if (!isElectron()) {
      set({ folders: [mockFolder], isLoading: false })
      return
    }
    set({ isLoading: true })
    try {
      const [assets, folders, tags, recent, settings] = await Promise.all([
        window.electronAPI.assets.get(get().filter),
        window.electronAPI.folders.get(),
        window.electronAPI.tags.get(),
        window.electronAPI.recent.get(20),
        window.electronAPI.settings.get()
      ])
      set({
        assets,
        folders,
        tags,
        recentItems: recent,
        settings,
        isLoading: false
      })
    } catch (error) {
      console.error('加载数据失败:', error)
      get().showToast('加载数据失败', 'error')
      set({ isLoading: false })
    }
  },

  loadFolders: async () => {
    if (!isElectron()) return
    const folders = await window.electronAPI.folders.get()
    set({ folders })
  },

  loadTags: async () => {
    if (!isElectron()) return
    const tags = await window.electronAPI.tags.get()
    set({ tags })
  },

  loadRecent: async () => {
    if (!isElectron()) return
    const recentItems = await window.electronAPI.recent.get(20)
    set({ recentItems })
  },

  loadSettings: async () => {
    if (!isElectron()) return
    const settings = await window.electronAPI.settings.get()
    set({ settings })
  },

  importFolder: async (path: string) => {
    if (!isElectron()) {
      get().showToast('请在 Electron 客户端中使用此功能', 'error')
      return false
    }
    set({ isImporting: true, importProgress: 0 })
    try {
      const result = await window.electronAPI.folder.import(path)
      if (result.success) {
        await get().loadData()
        get().showToast(`成功导入 ${result.count} 张图片`, 'success')
        return true
      } else {
        get().showToast(result.error || '导入失败', 'error')
        return false
      }
    } catch (error: any) {
      get().showToast(error.message || '导入失败', 'error')
      return false
    } finally {
      set({ isImporting: false, importProgress: 0 })
    }
  },

  refreshAssets: async () => {
    if (!isElectron()) return
    const assets = await window.electronAPI.assets.get(get().filter)
    set({ assets })
  },

  selectAsset: (id: string, multi: boolean = false) => {
    set(state => {
      if (multi) {
        const isSelected = state.selectedAssetIds.includes(id)
        return {
          selectedAssetIds: isSelected
            ? state.selectedAssetIds.filter(sid => sid !== id)
            : [...state.selectedAssetIds, id]
        }
      }
      return { selectedAssetIds: [id] }
    })
  },

  selectAllAssets: () => {
    set(state => ({ selectedAssetIds: state.assets.map(a => a.id) }))
  },

  clearSelection: () => {
    set({ selectedAssetIds: [] })
  },

  setPreviewAsset: async (id: string | null) => {
    if (id && isElectron()) {
      try {
        await window.electronAPI.assets.getById(id)
        await get().loadRecent()
      } catch (e) {
        console.error('Failed to update recent on preview:', e)
      }
    }
    set({ previewAssetId: id })
  },

  setActiveView: (view) => {
    set({ activeView: view })
  },

  toggleFavorite: async (id: string) => {
    if (!isElectron()) return
    await window.electronAPI.assets.toggleFavorite(id)
    await get().refreshAssets()
  },

  addTagsToAssets: async (assetIds: string[], tagIds: string[]) => {
    if (!isElectron()) return
    for (const assetId of assetIds) {
      await window.electronAPI.assets.addTags(assetId, tagIds)
    }
    await get().refreshAssets()
  },

  removeTagsFromAssets: async (assetIds: string[], tagIds: string[]) => {
    if (!isElectron()) return
    for (const assetId of assetIds) {
      await window.electronAPI.assets.removeTags(assetId, tagIds)
    }
    await get().refreshAssets()
  },

  deleteAssets: async (ids: string[], deleteFromDisk: boolean = false) => {
    if (!isElectron()) return
    await window.electronAPI.assets.delete(ids, deleteFromDisk)
    set(state => ({
      selectedAssetIds: state.selectedAssetIds.filter(id => !ids.includes(id)),
      previewAssetId: ids.includes(state.previewAssetId || '') ? null : state.previewAssetId
    }))
    await get().loadData()
  },

  addTag: async (name: string, parentId: string | null, color: string) => {
    if (!isElectron()) return
    await window.electronAPI.tags.add(name, parentId, color)
    await get().loadTags()
  },

  updateTag: async (tag: Tag) => {
    if (!isElectron()) return
    await window.electronAPI.tags.update(tag)
    await get().loadTags()
  },

  deleteTag: async (tagId: string) => {
    if (!isElectron()) return
    await window.electronAPI.tags.delete(tagId)
    await get().loadTags()
    await get().refreshAssets()
  },

  updateFilter: (filter) => {
    set(state => {
      const newFilter = { ...state.filter, ...filter }
      if (isElectron()) {
        window.electronAPI.assets.get(newFilter).then(assets => {
          set({ assets })
        })
      }
      return { filter: newFilter }
    })
  },

  resetFilter: () => {
    set({ filter: defaultFilter })
    get().refreshAssets()
  },

  findDuplicates: async (threshold: number = 10) => {
    if (!isElectron()) {
      get().showToast('请在 Electron 客户端中使用此功能', 'error')
      return
    }
    set({ isLoading: true })
    try {
      const groups = await window.electronAPI.duplicates.find(threshold)
      set({ duplicateGroups: groups, isLoading: false })
      if (groups.length === 0) {
        get().showToast('未发现重复图片', 'info')
      } else {
        get().showToast(`发现 ${groups.length} 组重复图片`, 'success')
      }
    } catch (error: any) {
      get().showToast(error.message || '检查重复失败', 'error')
      set({ isLoading: false })
    }
  },

  loadDuplicateGroups: async () => {
    if (!isElectron()) return
    const groups = await window.electronAPI.duplicates.getGroups()
    set({ duplicateGroups: groups })
  },

  showToast: (message, type = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    set(state => ({ toasts: [...state.toasts, { id, message, type }] }))
    setTimeout(() => {
      get().dismissToast(id)
    }, 3000)
  },

  dismissToast: (id: string) => {
    set(state => ({ toasts: state.toasts.filter(t => t.id !== id) }))
  },

  setShowBatchPanel: (show) => {
    set({ showBatchPanel: show })
  },

  setShowDuplicatesPanel: (show) => {
    set({ showDuplicatesPanel: show })
  }
}))
