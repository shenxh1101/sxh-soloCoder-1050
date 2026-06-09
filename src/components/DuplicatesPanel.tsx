import { useState } from 'react'
import { useStore } from '../store/useStore'
import { formatFileSize, formatDimensions, truncateString, isElectron, getElectronAPI } from '../utils/format'

export default function DuplicatesPanel() {
  const {
    duplicateGroups,
    assets,
    findDuplicates,
    isLoading,
    showToast,
    deleteAssets,
    setShowDuplicatesPanel,
    loadData
  } = useStore()

  const [threshold, setThreshold] = useState(10)
  const [selectedForDelete, setSelectedForDelete] = useState<Set<string>>(new Set())
  const [scanning, setScanning] = useState(false)

  const handleScan = async () => {
    setScanning(true)
    try {
      await findDuplicates(threshold)
    } finally {
      setScanning(false)
    }
  }

  const toggleSelectForDelete = (assetId: string, groupId: string) => {
    const key = `${groupId}:${assetId}`
    const newSelected = new Set(selectedForDelete)
    if (newSelected.has(key)) {
      newSelected.delete(key)
    } else {
      newSelected.add(key)
    }
    setSelectedForDelete(newSelected)
  }

  const selectAllButBest = (group: any) => {
    const newSelected = new Set(selectedForDelete)
    const groupAssets = group.images
      .map((id: string) => assets.find(a => a.id === id))
      .filter(Boolean)
    
    if (groupAssets.length > 1) {
      const best = groupAssets.reduce((best: any, curr: any) =>
        curr.fileSize > best.fileSize ? curr : best
      )
      
      group.images.forEach((id: string) => {
        if (id !== best.id) {
          newSelected.add(`${group.id}:${id}`)
        }
      })
    }
    setSelectedForDelete(newSelected)
  }

  const handleDeleteSelected = async () => {
    if (selectedForDelete.size === 0) {
      showToast('请先选择要删除的图片', 'info')
      return
    }

    const confirmed = confirm(
      `确定要删除选中的 ${selectedForDelete.size} 张图片吗？\n此操作会将文件从磁盘删除，不可撤销。`
    )
    if (!confirmed) return

    const assetIds = Array.from(selectedForDelete).map(key => key.split(':')[1])
    try {
      await deleteAssets(assetIds, true)
      setSelectedForDelete(new Set())
      await loadData()
      showToast(`成功删除 ${assetIds.length} 张重复图片`, 'success')
    } catch (error: any) {
      showToast(error.message || '删除失败', 'error')
    }
  }

  const handleExport = async () => {
    if (!isElectron()) {
      showToast('请在 Electron 客户端中使用此功能', 'error')
      return
    }
    const api = getElectronAPI()
    const outputPath = await api.dialog.save('导出素材包')
    if (!outputPath) return

    const allAssetIds = duplicateGroups.flatMap(g => g.images)
    const result = await api.export.assets(allAssetIds, {
      outputFolder: outputPath,
      includeMetadata: true,
      compress: false,
      quality: 80
    })

    if (result.success) {
      showToast(`成功导出 ${result.count} 张图片`, 'success')
      await loadData()
    } else {
      showToast(`导出失败: ${result.errors[0]}`, 'error')
    }
  }

  const validDuplicateGroups = duplicateGroups.filter(g => {
    const validImages = g.images.filter(id => assets.some(a => a.id === id))
    return validImages.length >= 2
  })

  const totalDuplicates = validDuplicateGroups.reduce((sum, g) => {
    const validImages = g.images.filter(id => assets.some(a => a.id === id))
    return sum + validImages.length
  }, 0)
  const totalWasted = validDuplicateGroups.reduce((sum, group) => {
    const sizes = group.images
      .map(id => assets.find(a => a.id === id)?.fileSize || 0)
      .filter(size => size > 0)
      .sort((a, b) => b - a)
    return sum + sizes.slice(1).reduce((s, size) => s + size, 0)
  }, 0)

  return (
    <div className="h-full flex flex-col bg-dark-900">
      <div className="h-14 border-b border-dark-700 flex items-center px-4 gap-4 bg-dark-800">
        <h2 className="text-white font-medium">重复检查</h2>
        <div className="flex-1" />
        {validDuplicateGroups.length > 0 && (
          <>
            <div className="text-sm text-gray-400">
              发现 <span className="text-yellow-400 font-medium">{validDuplicateGroups.length}</span> 组重复
              <span className="mx-2">|</span>
              共 <span className="text-white">{totalDuplicates}</span> 张图片
              <span className="mx-2">|</span>
              可释放 <span className="text-emerald-400">{formatFileSize(totalWasted)}</span>
            </div>
            <div className="h-6 w-px bg-dark-600" />
            <button
              onClick={handleExport}
              className="btn btn-success text-xs"
            >
              📦 导出全部
            </button>
            <button
              onClick={handleDeleteSelected}
              disabled={selectedForDelete.size === 0}
              className="btn btn-danger text-xs"
            >
              🗑️ 删除选中 ({selectedForDelete.size})
            </button>
          </>
        )}
        <button
          onClick={() => setShowDuplicatesPanel(false)}
          className="btn btn-secondary text-xs"
        >
          ✕ 关闭
        </button>
      </div>

      <div className="h-12 border-b border-dark-700 flex items-center px-4 gap-4 bg-dark-800/50">
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-400">相似度阈值:</label>
          <input
            type="range"
            value={threshold}
            onChange={e => setThreshold(parseInt(e.target.value))}
            min="0"
            max="20"
            className="w-32 slider"
          />
          <span className="text-xs text-primary-400 w-12">
            {threshold === 0 ? '完全相同' : `≤${threshold} 差异`}
          </span>
        </div>
        <button
          onClick={handleScan}
          disabled={scanning || isLoading}
          className="btn btn-primary text-xs"
        >
          {scanning ? '🔍 扫描中...' : '🔍 开始扫描'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {scanning || isLoading ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-500">
            <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p>正在分析图片相似度...</p>
            <p className="text-xs mt-2">这可能需要一些时间，具体取决于图片数量</p>
          </div>
        ) : validDuplicateGroups.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-500">
            <span className="text-6xl mb-4">🔍</span>
            <p className="text-lg mb-2">暂无重复图片</p>
            <p className="text-sm mb-4">点击「开始扫描」检查重复图片</p>
            <p className="text-xs max-w-md text-center">
              系统使用感知哈希算法（dHash）检测相似图片，可有效发现尺寸不同、格式不同的相似图片
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {validDuplicateGroups.map((group, groupIndex) => {
              const groupAssets = group.images
                .map(id => assets.find(a => a.id === id))
                .filter(Boolean)

              return (
                <div key={group.id} className="card">
                  <div className="p-3 border-b border-dark-700 flex items-center justify-between bg-dark-800">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-white">
                        第 {groupIndex + 1} 组
                      </span>
                      <span className="badge bg-yellow-500/20 text-yellow-400">
                        {group.similarity}% 相似
                      </span>
                      <span className="text-xs text-gray-400">
                        {groupAssets.length} 张图片
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => selectAllButBest({ ...group, id: group.id })}
                        className="text-xs text-primary-400 hover:text-primary-300"
                      >
                        智能选择（保留最大）
                      </button>
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                      {groupAssets.map((asset: any) => {
                        const isBest = asset.fileSize === Math.max(...groupAssets.map((a: any) => a.fileSize))
                        const isSelected = selectedForDelete.has(`${group.id}:${asset.id}`)

                        return (
                          <div
                            key={asset.id}
                            className={`relative rounded-lg overflow-hidden cursor-pointer transition-all ${
                              isSelected
                                ? 'ring-2 ring-red-500 opacity-60'
                                : 'hover:ring-2 hover:ring-primary-500'
                            }`}
                            onClick={() => toggleSelectForDelete(asset.id, group.id)}
                          >
                            <div className="aspect-square bg-dark-700">
                              <img
                                src={`file://${asset.thumbnailPath}`}
                                alt={asset.fileName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            {isBest && (
                              <div className="absolute top-2 left-2 badge bg-emerald-500/80 text-white text-[10px]">
                                推荐保留
                              </div>
                            )}
                            {isSelected && (
                              <div className="absolute top-2 right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
                                ✕
                              </div>
                            )}
                            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                              <p className="text-xs text-white truncate">
                                {truncateString(asset.fileName, 15)}
                              </p>
                              <div className="flex justify-between text-[10px] text-gray-300 mt-0.5">
                                <span>{formatDimensions(asset.width, asset.height)}</span>
                                <span>{formatFileSize(asset.fileSize)}</span>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
