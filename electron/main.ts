import { app, BrowserWindow, ipcMain, dialog, shell, Notification } from 'electron'
import * as path from 'path'
import * as fs from 'fs'
import {
  importFolder,
  generateThumbnail,
  getImageInfo,
  batchRename,
  batchCompress,
  batchConvertFormat,
  findDuplicateImages,
  deleteFiles,
  exportAssets,
  getDominantColors,
  computeDHash
} from './imageProcessor'
import { Database } from './database'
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

let mainWindow: BrowserWindow | null = null
let db: Database

const isDev = process.env.NODE_ENV === 'development'

function createWindow() {
  const preloadPath = path.join(__dirname, 'preload.js')
  const distDir = path.join(__dirname, '..', '..', 'dist')
  
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 600,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
    },
    frame: true,
    show: false
  })

  console.log('Preload script path:', preloadPath)
  console.log('Preload script exists:', fs.existsSync(preloadPath))
  console.log('__dirname:', __dirname)

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(distDir, 'index.html'))
  }

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  const appDataPath = app.getPath('userData')
  db = new Database(appDataPath)
  db.init()

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

ipcMain.handle('folder:select', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openDirectory']
  })
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0]
  }
  return null
})

ipcMain.handle('folder:import', async (_, folderPath: string) => {
  try {
    const appDataPath = app.getPath('userData')
    const thumbnailDir = path.join(appDataPath, 'thumbnails')
    
    if (!fs.existsSync(thumbnailDir)) {
      fs.mkdirSync(thumbnailDir, { recursive: true })
    }

    const folderId = `folder_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const folderName = path.basename(folderPath)
    
    const folder: Folder = {
      id: folderId,
      path: folderPath,
      name: folderName,
      importedAt: Date.now(),
      imageCount: 0
    }

    const { images, count } = await importFolder(folderPath, thumbnailDir, async (imagePath, stats) => {
      try {
        const info = await getImageInfo(imagePath)
        const thumbPath = await generateThumbnail(imagePath, thumbnailDir)
        const dominantColors = await getDominantColors(imagePath)
        const dhash = await computeDHash(imagePath)

        const assetId = `asset_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        const asset: ImageAsset = {
          id: assetId,
          filePath: imagePath,
          fileName: path.basename(imagePath),
          fileSize: stats.size,
          width: info.width,
          height: info.height,
          format: info.format,
          mimeType: info.mimeType,
          thumbnailPath: thumbPath,
          dominantColors,
          dhash,
          tags: [],
          isFavorite: false,
          createdAt: stats.birthtimeMs,
          updatedAt: stats.mtimeMs,
          lastUsedAt: null,
          importedAt: Date.now(),
          folderId
        }

        db.addAsset(asset)
        return asset
      } catch (error) {
        console.error(`处理图片失败 ${imagePath}:`, error)
        return null
      }
    })

    folder.imageCount = count
    db.addFolder(folder)

    return { success: true, folder, images, count }
  } catch (error: any) {
    console.error('导入文件夹失败:', error)
    return { success: false, error: error.message }
  }
})

ipcMain.handle('assets:get', async (_, filter: FilterOptions) => {
  return db.getAssets(filter)
})

ipcMain.handle('asset:get', async (_, id: string) => {
  const asset = db.getAsset(id)
  if (asset) {
    db.updateLastUsed(id)
  }
  return asset
})

ipcMain.handle('asset:update', async (_, asset: ImageAsset) => {
  return db.updateAsset(asset)
})

ipcMain.handle('asset:toggleFavorite', async (_, id: string) => {
  return db.toggleFavorite(id)
})

ipcMain.handle('asset:addTags', async (_, assetId: string, tagIds: string[]) => {
  return db.addTagsToAsset(assetId, tagIds)
})

ipcMain.handle('asset:removeTags', async (_, assetId: string, tagIds: string[]) => {
  return db.removeTagsFromAsset(assetId, tagIds)
})

ipcMain.handle('asset:delete', async (_, ids: string[], deleteFromDisk: boolean = false) => {
  if (deleteFromDisk) {
    const assets = ids.map(id => db.getAsset(id)).filter(Boolean) as ImageAsset[]
    const filePaths = assets.map(a => a.filePath)
    await deleteFiles(filePaths)
  }
  return db.deleteAssets(ids)
})

ipcMain.handle('folders:get', async () => {
  return db.getFolders()
})

ipcMain.handle('folder:delete', async (_, folderId: string, deleteAssets: boolean = false) => {
  return db.deleteFolder(folderId, deleteAssets)
})

ipcMain.handle('tags:get', async () => {
  return db.getTags()
})

ipcMain.handle('tag:add', async (_, name: string, parentId: string | null, color: string) => {
  const tag: Tag = {
    id: `tag_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    name,
    parentId,
    color,
    createdAt: Date.now(),
    order: Date.now()
  }
  return db.addTag(tag)
})

ipcMain.handle('tag:update', async (_, tag: Tag) => {
  return db.updateTag(tag)
})

ipcMain.handle('tag:delete', async (_, tagId: string) => {
  return db.deleteTag(tagId)
})

ipcMain.handle('recent:get', async (_, limit: number = 20) => {
  return db.getRecent(limit)
})

ipcMain.handle('batch:rename', async (_, assetIds: string[], options: BatchRenameOptions) => {
  const assets = assetIds.map(id => db.getAsset(id)).filter(Boolean) as ImageAsset[]
  const results = await batchRename(assets, options)
  
  for (const result of results) {
    if (result.success && result.newPath) {
      const asset = assets.find(a => a.filePath === result.oldPath)
      if (asset) {
        asset.filePath = result.newPath
        asset.fileName = path.basename(result.newPath)
        db.updateAsset(asset)
      }
    }
  }
  
  return results
})

ipcMain.handle('batch:compress', async (_, assetIds: string[], options: BatchCompressOptions) => {
  const assets = assetIds.map(id => db.getAsset(id)).filter(Boolean) as ImageAsset[]
  return batchCompress(assets, options)
})

ipcMain.handle('batch:convert', async (_, assetIds: string[], options: BatchConvertOptions) => {
  const assets = assetIds.map(id => db.getAsset(id)).filter(Boolean) as ImageAsset[]
  return batchConvertFormat(assets, options)
})

ipcMain.handle('duplicates:find', async (_, threshold: number = 10) => {
  const assets = db.getAllAssets()
  const groups = await findDuplicateImages(assets, threshold)
  
  for (const group of groups) {
    const dupGroup: DuplicateGroup = {
      id: `dup_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      images: group.images,
      similarity: group.similarity,
      createdAt: Date.now()
    }
    db.addDuplicateGroup(dupGroup)
  }
  
  return groups
})

ipcMain.handle('duplicates:getGroups', async () => {
  return db.getDuplicateGroups()
})

ipcMain.handle('export:assets', async (_, assetIds: string[], options: ExportOptions) => {
  const assets = assetIds.map(id => db.getAsset(id)).filter(Boolean) as ImageAsset[]
  const result = await exportAssets(assets, options)
  
  for (const asset of assets) {
    db.updateLastUsed(asset.id)
  }
  
  return result
})

ipcMain.handle('settings:get', async () => {
  return db.getSettings()
})

ipcMain.handle('settings:update', async (_, settings: AppSettings) => {
  return db.updateSettings(settings)
})

ipcMain.handle('file:open', async (_, filePath: string) => {
  try {
    const asset = db.getAllAssets().find(a => a.filePath === filePath)
    if (asset) {
      db.updateLastUsed(asset.id)
    }
    shell.openPath(filePath)
    return true
  } catch {
    return false
  }
})

ipcMain.handle('file:showInFolder', async (_, filePath: string) => {
  try {
    const asset = db.getAllAssets().find(a => a.filePath === filePath)
    if (asset) {
      db.updateLastUsed(asset.id)
    }
    shell.showItemInFolder(filePath)
    return true
  } catch {
    return false
  }
})

ipcMain.handle('dialog:save', async (_, defaultPath: string) => {
  const result = await dialog.showSaveDialog(mainWindow!, {
    defaultPath
  })
  if (!result.canceled) {
    return result.filePath
  }
  return null
})

ipcMain.handle('app:notify', async (_, title: string, body: string) => {
  new Notification({ title, body }).show()
})
