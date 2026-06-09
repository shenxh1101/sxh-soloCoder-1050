import { useState } from 'react'
import { useStore } from '../store/useStore'
import FilterPanel from './FilterPanel'
import ImageGrid from './ImageGrid'
import { formatFileSize, isElectron, getElectronAPI } from '../utils/format'

export default function LibraryView() {
  const {
    assets,
    selectedAssetIds,
    clearSelection,
    selectAllAssets,
    setShowBatchPanel,
    selectedAssetIds: selIds,
    isImporting,
    isLoading,
    showToast,
    loadData
  } = useStore()

  const [showFilters, setShowFilters] = useState(true)

  const selectedCount = selectedAssetIds.length
  const selectedAssets = assets.filter(a => selectedAssetIds.includes(a.id))
  const totalSize = selectedAssets.reduce((sum, a) => sum + a.fileSize, 0)

  const handleExport = async () => {
    if (selectedCount === 0) {
      showToast('请先选择要导出的图片', 'info')
      return
    }
    if (!isElectron()) {
      showToast('请在 Electron 客户端中使用此功能', 'error')
      return
    }

    const api = getElectronAPI()
    const outputPath = await api.dialog.save('导出素材包')
    if (!outputPath) return

    const result = await api.export.assets(selectedAssetIds, {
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

  const handleBatchProcess = () => {
    if (selectedCount === 0) {
      showToast('请先选择要处理的图片', 'info')
      return
    }
    setShowBatchPanel(true)
  }

  return (
    <div className="h-full flex flex-col bg-dark-900">
      <div className="h-12 border-b border-dark-700 flex items-center px-4 gap-3 bg-dark-800">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`btn btn-secondary text-xs ${showFilters ? 'bg-primary-500/20 border-primary-500' : ''}`}
        >
          {showFilters ? '🔍 隐藏筛选' : '🔍 显示筛选'}
        </button>

        <div className="h-6 w-px bg-dark-600" />

        <button
          onClick={selectAllAssets}
          className="btn btn-secondary text-xs"
          disabled={assets.length === 0}
        >
          全选
        </button>
        <button
          onClick={clearSelection}
          className="btn btn-secondary text-xs"
          disabled={selectedCount === 0}
        >
          取消选择
        </button>

        <div className="h-6 w-px bg-dark-600" />

        <button
          onClick={handleBatchProcess}
          className="btn btn-primary text-xs"
          disabled={selectedCount === 0}
        >
          ⚙️ 批量处理
        </button>
        <button
          onClick={handleExport}
          className="btn btn-success text-xs"
          disabled={selectedCount === 0}
        >
          📦 导出选中
        </button>

        <div className="flex-1" />

        {selectedCount > 0 && (
          <div className="text-sm text-gray-400">
            已选择 <span className="text-white font-medium">{selectedCount}</span> 张
            <span className="mx-2">|</span>
            共 <span className="text-white">{formatFileSize(totalSize)}</span>
          </div>
        )}
      </div>

      <div className="flex-1 flex overflow-hidden">
        {showFilters && (
          <div className="w-72 border-r border-dark-700 bg-dark-800 overflow-y-auto">
            <FilterPanel />
          </div>
        )}
        <div className="flex-1 overflow-hidden">
          {isLoading || isImporting ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-500">
              <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mb-4" />
              <p>{isImporting ? '正在导入图片...' : '加载中...'}</p>
            </div>
          ) : assets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-500">
              <span className="text-6xl mb-4">🖼️</span>
              <p className="text-lg mb-2">暂无图片</p>
              <p className="text-sm">点击左侧「导入文件夹」或拖拽文件夹到窗口开始</p>
            </div>
          ) : (
            <ImageGrid />
          )}
        </div>
      </div>
    </div>
  )
}
