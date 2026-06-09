import { useState, useEffect } from 'react'
import { useStore } from '../store/useStore'
import { formatFileSize, formatDate, formatDimensions, formatAspectRatio, getContrastColor, isElectron, getElectronAPI } from '../utils/format'
import type { ImageAsset } from '../types'

export default function PreviewModal() {
  const {
    previewAssetId,
    setPreviewAsset,
    assets,
    tags,
    toggleFavorite,
    addTagsToAssets,
    removeTagsFromAssets,
    deleteAssets,
    showToast
  } = useStore()

  const [asset, setAsset] = useState<ImageAsset | null>(null)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [showAddTag, setShowAddTag] = useState(false)
  const [tagFilter, setTagFilter] = useState('')

  useEffect(() => {
    if (previewAssetId) {
      const found = assets.find(a => a.id === previewAssetId)
      setAsset(found || null)
      setImageLoaded(false)
    } else {
      setAsset(null)
    }
  }, [previewAssetId, assets])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewAsset(null)
      }
      if (e.key === 'ArrowLeft' && asset) {
        const currentIndex = assets.findIndex(a => a.id === asset.id)
        if (currentIndex > 0) {
          setPreviewAsset(assets[currentIndex - 1].id)
        }
      }
      if (e.key === 'ArrowRight' && asset) {
        const currentIndex = assets.findIndex(a => a.id === asset.id)
        if (currentIndex < assets.length - 1) {
          setPreviewAsset(assets[currentIndex + 1].id)
        }
      }
    }

    if (previewAssetId) {
      window.addEventListener('keydown', handleKeyDown)
    }
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [previewAssetId, asset, assets])

  if (!previewAssetId || !asset) return null

  const assetTags = asset.tags
    .map(tagId => tags.find(t => t.id === tagId))
    .filter(Boolean)

  const availableTags = tags.filter(
    t => !asset.tags.includes(t.id) && t.name.toLowerCase().includes(tagFilter.toLowerCase())
  )

  const handleDelete = async (fromDisk: boolean) => {
    const confirmed = confirm(
      fromDisk
        ? '确定要从磁盘删除此文件吗？此操作不可撤销。'
        : '确定要从库中移除吗？源文件不会被删除。'
    )
    if (confirmed) {
      await deleteAssets([asset.id], fromDisk)
      setPreviewAsset(null)
      showToast('删除成功', 'success')
    }
  }

  const currentIndex = assets.findIndex(a => a.id === asset.id)
  const canGoPrev = currentIndex > 0
  const canGoNext = currentIndex < assets.length - 1

  return (
    <div className="modal-backdrop" onClick={() => setPreviewAsset(null)}>
      <div
        className="modal-content w-[900px] max-w-[95vw]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-dark-600">
          <div>
            <h3 className="text-white font-medium truncate" title={asset.fileName}>
              {asset.fileName}
            </h3>
            <p className="text-xs text-gray-500">{asset.filePath}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleFavorite(asset.id)}
              className="btn btn-secondary text-xs"
            >
              {asset.isFavorite ? '💛 已收藏' : '⭐ 收藏'}
            </button>
            <button
              onClick={() => isElectron() && getElectronAPI().file.open(asset.filePath)}
              className="btn btn-secondary text-xs"
            >
              🔍 打开原图
            </button>
            <button
              onClick={() => isElectron() && getElectronAPI().file.showInFolder(asset.filePath)}
              className="btn btn-secondary text-xs"
            >
              📁 所在位置
            </button>
            <button
              onClick={() => setPreviewAsset(null)}
              className="btn btn-secondary text-xs w-8 p-0 justify-center"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 flex items-center justify-center bg-dark-900 p-8 relative">
            {!imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            <img
              src={`file://${asset.filePath}`}
              alt={asset.fileName}
              className={`max-w-full max-h-full object-contain transition-opacity ${
                imageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              onLoad={() => setImageLoaded(true)}
            />

            {canGoPrev && (
              <button
                onClick={() => setPreviewAsset(assets[currentIndex - 1].id)}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white text-xl transition-colors"
              >
                ‹
              </button>
            )}
            {canGoNext && (
              <button
                onClick={() => setPreviewAsset(assets[currentIndex + 1].id)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white text-xl transition-colors"
              >
                ›
              </button>
            )}
          </div>

          <div className="w-72 border-l border-dark-600 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">基本信息</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">尺寸</span>
                    <span className="text-white">{formatDimensions(asset.width, asset.height)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">比例</span>
                    <span className="text-white">{formatAspectRatio(asset.width, asset.height)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">格式</span>
                    <span className="text-white uppercase">{asset.format}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">大小</span>
                    <span className="text-white">{formatFileSize(asset.fileSize)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">创建时间</span>
                    <span className="text-white text-xs">{formatDate(asset.createdAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">导入时间</span>
                    <span className="text-white text-xs">{formatDate(asset.importedAt)}</span>
                  </div>
                  {asset.lastUsedAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">最近使用</span>
                      <span className="text-white text-xs">{formatDate(asset.lastUsedAt)}</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">主色调</h4>
                <div className="flex gap-2">
                  {asset.dominantColors.map((color, i) => (
                    <div
                      key={i}
                      className="w-10 h-10 rounded-lg border-2 border-dark-600 cursor-pointer hover:scale-110 transition-transform"
                      style={{ backgroundColor: color }}
                      title={color}
                      onClick={() => {
                        useStore.getState().updateFilter({ colors: [color] })
                        setPreviewAsset(null)
                      }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-gray-500 uppercase">标签</h4>
                  <button
                    onClick={() => setShowAddTag(!showAddTag)}
                    className="text-xs text-primary-400 hover:text-primary-300"
                  >
                    + 添加
                  </button>
                </div>

                {showAddTag && (
                  <div className="mb-3">
                    <input
                      type="text"
                      value={tagFilter}
                      onChange={e => setTagFilter(e.target.value)}
                      placeholder="搜索标签..."
                      className="input text-xs mb-2"
                      autoFocus
                    />
                    <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                      {availableTags.map(tag => (
                        <button
                          key={tag.id}
                          onClick={async () => {
                            await addTagsToAssets([asset.id], [tag.id])
                            setTagFilter('')
                            setShowAddTag(false)
                            showToast('标签已添加', 'success')
                          }}
                          className="px-2 py-1 rounded text-xs"
                          style={{
                            backgroundColor: tag.color + '40',
                            color: tag.color
                          }}
                        >
                          {tag.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-1">
                  {assetTags.length === 0 ? (
                    <span className="text-xs text-gray-500">暂无标签</span>
                  ) : (
                    assetTags.map(tag => tag && (
                      <span
                        key={tag.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs cursor-pointer hover:brightness-110"
                        style={{
                          backgroundColor: tag.color,
                          color: getContrastColor(tag.color)
                        }}
                      >
                        {tag.name}
                        <button
                          onClick={async (e) => {
                            e.stopPropagation()
                            await removeTagsFromAssets([asset.id], [tag.id])
                            showToast('标签已移除', 'success')
                          }}
                          className="hover:opacity-70"
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-dark-600 space-y-2">
              <button
                onClick={() => handleDelete(false)}
                className="w-full btn btn-secondary text-xs"
              >
                🗑️ 从库中移除
              </button>
              <button
                onClick={() => handleDelete(true)}
                className="w-full btn btn-danger text-xs"
              >
                💀 从磁盘删除
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 py-2 border-t border-dark-600 flex items-center justify-between text-xs text-gray-500">
          <span>{currentIndex + 1} / {assets.length}</span>
          <span>← → 切换 | ESC 关闭</span>
        </div>
      </div>
    </div>
  )
}
