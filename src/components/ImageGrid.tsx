import { useState, useRef, useEffect } from 'react'
import { useStore } from '../store/useStore'
import ImageCard from './ImageCard'
import { isElectron, getElectronAPI } from '../utils/format'

export default function ImageGrid() {
  const {
    assets,
    selectedAssetIds,
    selectAsset,
    setPreviewAsset,
    toggleFavorite,
    addTagsToAssets,
    deleteAssets,
    showToast,
    tags
  } = useStore()

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; assetId: string } | null>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null)
      }
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [])

  const handleContextMenu = (e: React.MouseEvent, assetId: string) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({ x: e.clientX, y: e.clientY, assetId })
  }

  const handleDoubleClick = (assetId: string) => {
    setPreviewAsset(assetId)
  }

  const handleOpen = (assetId: string) => {
    const asset = assets.find(a => a.id === assetId)
    if (asset && isElectron()) {
      getElectronAPI().file.open(asset.filePath)
    }
    setContextMenu(null)
  }

  const handleShowInFolder = (assetId: string) => {
    const asset = assets.find(a => a.id === assetId)
    if (asset && isElectron()) {
      getElectronAPI().file.showInFolder(asset.filePath)
    }
    setContextMenu(null)
  }

  const handleToggleFavorite = async (assetId: string) => {
    await toggleFavorite(assetId)
    setContextMenu(null)
  }

  const handleDelete = async (assetId: string, fromDisk: boolean) => {
    const confirmed = confirm(
      fromDisk
        ? '确定要从磁盘删除此文件吗？此操作不可撤销。'
        : '确定要从库中移除吗？源文件不会被删除。'
    )
    if (confirmed) {
      await deleteAssets([assetId], fromDisk)
      showToast('删除成功', 'success')
    }
    setContextMenu(null)
  }

  const handleAddTag = async (assetId: string, tagId: string) => {
    await addTagsToAssets([assetId], [tagId])
    showToast('标签已添加', 'success')
    setContextMenu(null)
  }

  return (
    <div
      className="h-full overflow-y-auto bg-dark-900"
      onClick={() => setContextMenu(null)}
    >
      <div className="image-grid">
        {assets.map(asset => (
          <ImageCard
            key={asset.id}
            asset={asset}
            isSelected={selectedAssetIds.includes(asset.id)}
            onSelect={(e) => selectAsset(asset.id, e.ctrlKey || e.metaKey)}
            onDoubleClick={() => handleDoubleClick(asset.id)}
            onContextMenu={(e) => handleContextMenu(e, asset.id)}
          />
        ))}
      </div>

      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <div
            className="context-menu-item"
            onClick={() => handleOpen(contextMenu.assetId)}
          >
            🔍 打开原图
          </div>
          <div
            className="context-menu-item"
            onClick={() => handleShowInFolder(contextMenu.assetId)}
          >
            📁 在文件夹中显示
          </div>
          <div
            className="context-menu-item"
            onClick={() => handleToggleFavorite(contextMenu.assetId)}
          >
            {assets.find(a => a.id === contextMenu.assetId)?.isFavorite ? '💛 取消收藏' : '⭐ 添加收藏'}
          </div>
          
          {tags.length > 0 && (
            <>
              <div className="divider" />
              <div className="px-3 py-1 text-xs text-gray-500">添加标签</div>
              <div className="px-2 pb-2">
                <div className="flex flex-wrap gap-1">
                  {tags.slice(0, 8).map(tag => (
                    <button
                      key={tag.id}
                      onClick={() => handleAddTag(contextMenu.assetId, tag.id)}
                      className="px-2 py-0.5 rounded text-xs"
                      style={{ backgroundColor: tag.color + '40', color: tag.color }}
                    >
                      {tag.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          
          <div className="divider" />
          <div
            className="context-menu-item"
            onClick={() => handleDelete(contextMenu.assetId, false)}
          >
            🗑️ 从库中移除
          </div>
          <div
            className="context-menu-item danger"
            onClick={() => handleDelete(contextMenu.assetId, true)}
          >
            💀 从磁盘删除
          </div>
        </div>
      )}
    </div>
  )
}
