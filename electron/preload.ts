import { contextBridge, ipcRenderer } from 'electron'
import type {
  ImageAsset,
  Folder,
  Tag,
  DuplicateGroup,
  RecentItem,
  FilterOptions,
  BatchRenameOptions,
  BatchCompressOptions,
  BatchConvertOptions,
  ExportOptions,
  AppSettings
} from '../src/types'

const electronAPI = {
  folder: {
    select: () => ipcRenderer.invoke('folder:select'),
    import: (path: string) => ipcRenderer.invoke('folder:import', path)
  },
  assets: {
    get: (filter: FilterOptions) => ipcRenderer.invoke('assets:get', filter),
    getById: (id: string) => ipcRenderer.invoke('asset:get', id),
    update: (asset: ImageAsset) => ipcRenderer.invoke('asset:update', asset),
    toggleFavorite: (id: string) => ipcRenderer.invoke('asset:toggleFavorite', id),
    addTags: (assetId: string, tagIds: string[]) => ipcRenderer.invoke('asset:addTags', assetId, tagIds),
    removeTags: (assetId: string, tagIds: string[]) => ipcRenderer.invoke('asset:removeTags', assetId, tagIds),
    delete: (ids: string[], deleteFromDisk?: boolean) => ipcRenderer.invoke('asset:delete', ids, deleteFromDisk)
  },
  folders: {
    get: () => ipcRenderer.invoke('folders:get'),
    delete: (folderId: string, deleteAssets?: boolean) => ipcRenderer.invoke('folder:delete', folderId, deleteAssets)
  },
  tags: {
    get: () => ipcRenderer.invoke('tags:get'),
    add: (name: string, parentId: string | null, color: string) => ipcRenderer.invoke('tag:add', name, parentId, color),
    update: (tag: Tag) => ipcRenderer.invoke('tag:update', tag),
    delete: (tagId: string) => ipcRenderer.invoke('tag:delete', tagId)
  },
  recent: {
    get: (limit?: number) => ipcRenderer.invoke('recent:get', limit)
  },
  batch: {
    rename: (assetIds: string[], options: BatchRenameOptions) => ipcRenderer.invoke('batch:rename', assetIds, options),
    compress: (assetIds: string[], options: BatchCompressOptions) => ipcRenderer.invoke('batch:compress', assetIds, options),
    convert: (assetIds: string[], options: BatchConvertOptions) => ipcRenderer.invoke('batch:convert', assetIds, options)
  },
  duplicates: {
    find: (threshold?: number) => ipcRenderer.invoke('duplicates:find', threshold),
    getGroups: () => ipcRenderer.invoke('duplicates:getGroups')
  },
  export: {
    assets: (assetIds: string[], options: ExportOptions) => ipcRenderer.invoke('export:assets', assetIds, options)
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (settings: AppSettings) => ipcRenderer.invoke('settings:update', settings)
  },
  file: {
    open: (filePath: string) => ipcRenderer.invoke('file:open', filePath),
    showInFolder: (filePath: string) => ipcRenderer.invoke('file:showInFolder', filePath)
  },
  dialog: {
    save: (defaultPath: string) => ipcRenderer.invoke('dialog:save', defaultPath)
  },
  app: {
    notify: (title: string, body: string) => ipcRenderer.invoke('app:notify', title, body)
  }
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
