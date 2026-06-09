import { useState } from 'react'
import { useStore } from '../store/useStore'
import { formatFileSize, isElectron, getElectronAPI } from '../utils/format'

export default function BatchPanel() {
  const {
    selectedAssetIds,
    assets,
    setShowBatchPanel,
    showToast,
    refreshAssets,
    loadData
  } = useStore()

  const [activeTab, setActiveTab] = useState<'rename' | 'compress' | 'convert'>('rename')
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [results, setResults] = useState<any[]>([])

  const [renameOptions, setRenameOptions] = useState({
    prefix: '',
    startIndex: 1,
    padding: 3,
    suffix: '',
    keepOriginalName: false
  })

  const [compressOptions, setCompressOptions] = useState({
    quality: 80,
    maxWidth: null as number | null,
    maxHeight: null as number | null,
    format: 'jpg' as string,
    outputFolder: ''
  })

  const [convertOptions, setConvertOptions] = useState({
    format: 'webp' as string,
    quality: 90,
    outputFolder: ''
  })

  const selectedAssets = assets.filter(a => selectedAssetIds.includes(a.id))
  const totalSize = selectedAssets.reduce((sum, a) => sum + a.fileSize, 0)

  const handleSelectOutputFolder = async () => {
    if (!isElectron()) {
      showToast('请在 Electron 客户端中使用此功能', 'error')
      return
    }
    const path = await getElectronAPI().folder.select()
    if (path) {
      if (activeTab === 'compress') {
        setCompressOptions(o => ({ ...o, outputFolder: path }))
      } else {
        setConvertOptions(o => ({ ...o, outputFolder: path }))
      }
    }
  }

  const handleRename = async () => {
    if (!isElectron()) {
      showToast('请在 Electron 客户端中使用此功能', 'error')
      return
    }
    setProcessing(true)
    setProgress(0)
    setResults([])

    try {
      const result = await getElectronAPI().batch.rename(selectedAssetIds, renameOptions)
      setResults(result)
      
      const success = result.filter((r: any) => r.success).length
      const failed = result.filter((r: any) => !r.success).length

      if (success > 0) {
        showToast(`成功重命名 ${success} 个文件${failed > 0 ? `，${failed} 个失败` : ''}`, success > 0 ? 'success' : 'error')
      } else {
        showToast('重命名失败', 'error')
      }

      await loadData()
    } catch (error: any) {
      showToast(error.message || '重命名失败', 'error')
    } finally {
      setProcessing(false)
    }
  }

  const handleCompress = async () => {
    if (!compressOptions.outputFolder) {
      showToast('请选择输出文件夹', 'info')
      return
    }
    if (!isElectron()) {
      showToast('请在 Electron 客户端中使用此功能', 'error')
      return
    }

    setProcessing(true)
    setProgress(0)
    setResults([])

    try {
      const result = await getElectronAPI().batch.compress(selectedAssetIds, compressOptions)
      setResults(result)

      const success = result.filter((r: any) => r.success)
      const totalOriginal = success.reduce((sum: number, r: any) => sum + (r.originalSize || 0), 0)
      const totalCompressed = success.reduce((sum: number, r: any) => sum + (r.compressedSize || 0), 0)
      const savings = totalOriginal > 0 ? Math.round((1 - totalCompressed / totalOriginal) * 100) : 0

      showToast(
        `压缩完成：${success.length} 个成功，${result.length - success.length} 个失败，节省 ${savings}% 空间`,
        success.length > 0 ? 'success' : 'error'
      )
    } catch (error: any) {
      showToast(error.message || '压缩失败', 'error')
    } finally {
      setProcessing(false)
    }
  }

  const handleConvert = async () => {
    if (!convertOptions.outputFolder) {
      showToast('请选择输出文件夹', 'info')
      return
    }
    if (!isElectron()) {
      showToast('请在 Electron 客户端中使用此功能', 'error')
      return
    }

    setProcessing(true)
    setProgress(0)
    setResults([])

    try {
      const result = await getElectronAPI().batch.convert(selectedAssetIds, convertOptions)
      setResults(result)

      const success = result.filter((r: any) => r.success).length
      showToast(
        `转换完成：${success} 个成功，${result.length - success} 个失败`,
        success > 0 ? 'success' : 'error'
      )
    } catch (error: any) {
      showToast(error.message || '转换失败', 'error')
    } finally {
      setProcessing(false)
    }
  }

  const getPreviewName = (asset: typeof selectedAssets[0], index: number) => {
    if (renameOptions.keepOriginalName) {
      const ext = asset.fileName.slice(asset.fileName.lastIndexOf('.'))
      return `${renameOptions.prefix}${asset.fileName.slice(0, -ext.length)}${renameOptions.suffix}${ext}`
    } else {
      const ext = asset.fileName.slice(asset.fileName.lastIndexOf('.'))
      const paddedIndex = String(renameOptions.startIndex + index).padStart(renameOptions.padding, '0')
      return `${renameOptions.prefix}${paddedIndex}${renameOptions.suffix}${ext}`
    }
  }

  return (
    <div className="h-full flex flex-col bg-dark-900">
      <div className="h-14 border-b border-dark-700 flex items-center px-4 gap-4 bg-dark-800">
        <h2 className="text-white font-medium">批量处理</h2>
        <div className="flex-1" />
        <div className="text-sm text-gray-400">
          已选择 <span className="text-white font-medium">{selectedAssets.length}</span> 张图片
          <span className="mx-2">|</span>
          共 <span className="text-white">{formatFileSize(totalSize)}</span>
        </div>
        <button
          onClick={() => setShowBatchPanel(false)}
          className="btn btn-secondary text-xs"
        >
          ✕ 关闭
        </button>
      </div>

      {selectedAssets.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-gray-500">
          <div className="text-center">
            <span className="text-5xl mb-4 block">📸</span>
            <p>请先在素材库中选择要处理的图片</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden">
          <div className="w-80 border-r border-dark-700 flex flex-col overflow-hidden">
            <div className="flex border-b border-dark-700">
              {[
                { key: 'rename', label: '重命名', icon: '📝' },
                { key: 'compress', label: '压缩', icon: '🗜️' },
                { key: 'convert', label: '格式转换', icon: '🔄' }
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  className={`flex-1 py-3 text-sm font-medium transition-colors ${
                    activeTab === tab.key
                      ? 'text-primary-400 border-b-2 border-primary-400 bg-dark-700/50'
                      : 'text-gray-400 hover:text-white hover:bg-dark-700/30'
                  }`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeTab === 'rename' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">前缀</label>
                    <input
                      type="text"
                      value={renameOptions.prefix}
                      onChange={e => setRenameOptions(o => ({ ...o, prefix: e.target.value }))}
                      placeholder="例如: design_"
                      className="input text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="keepOriginal"
                      checked={renameOptions.keepOriginalName}
                      onChange={e => setRenameOptions(o => ({ ...o, keepOriginalName: e.target.checked }))}
                      className="rounded bg-dark-700 border-dark-600"
                    />
                    <label htmlFor="keepOriginal" className="text-sm text-gray-300">
                      保留原文件名
                    </label>
                  </div>
                  {!renameOptions.keepOriginalName && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-2">起始序号</label>
                          <input
                            type="number"
                            value={renameOptions.startIndex}
                            onChange={e => setRenameOptions(o => ({ ...o, startIndex: parseInt(e.target.value) || 1 }))}
                            min="1"
                            className="input text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-2">位数</label>
                          <select
                            value={renameOptions.padding}
                            onChange={e => setRenameOptions(o => ({ ...o, padding: parseInt(e.target.value) }))}
                            className="select text-sm"
                          >
                            <option value={2}>2位 (01)</option>
                            <option value={3}>3位 (001)</option>
                            <option value={4}>4位 (0001)</option>
                            <option value={5}>5位 (00001)</option>
                          </select>
                        </div>
                      </div>
                    </>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">后缀</label>
                    <input
                      type="text"
                      value={renameOptions.suffix}
                      onChange={e => setRenameOptions(o => ({ ...o, suffix: e.target.value }))}
                      placeholder="例如: _v1"
                      className="input text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">预览</label>
                    <div className="bg-dark-800 rounded-md p-3 text-sm space-y-1">
                      {selectedAssets.slice(0, 3).map((asset, i) => (
                        <div key={asset.id} className="flex justify-between">
                          <span className="text-gray-500 truncate mr-2">{asset.fileName}</span>
                          <span className="text-primary-400">→</span>
                          <span className="text-white truncate ml-2">{getPreviewName(asset, i)}</span>
                        </div>
                      ))}
                      {selectedAssets.length > 3 && (
                        <div className="text-gray-500 text-center pt-1">
                          ...还有 {selectedAssets.length - 3} 个文件
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={handleRename}
                    disabled={processing}
                    className="w-full btn btn-primary"
                  >
                    {processing ? '处理中...' : '开始重命名'}
                  </button>
                </>
              )}

              {activeTab === 'compress' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">
                      质量: {compressOptions.quality}%
                    </label>
                    <input
                      type="range"
                      value={compressOptions.quality}
                      onChange={e => setCompressOptions(o => ({ ...o, quality: parseInt(e.target.value) }))}
                      min="1"
                      max="100"
                      className="slider"
                    />
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>小体积</span>
                      <span>高质量</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">输出格式</label>
                    <select
                      value={compressOptions.format}
                      onChange={e => setCompressOptions(o => ({ ...o, format: e.target.value }))}
                      className="select text-sm"
                    >
                      <option value="jpg">JPEG</option>
                      <option value="png">PNG</option>
                      <option value="webp">WebP</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2">最大宽度</label>
                      <input
                        type="number"
                        value={compressOptions.maxWidth ?? ''}
                        onChange={e => setCompressOptions(o => ({ ...o, maxWidth: e.target.value ? parseInt(e.target.value) : null }))}
                        placeholder="px"
                        className="input text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2">最大高度</label>
                      <input
                        type="number"
                        value={compressOptions.maxHeight ?? ''}
                        onChange={e => setCompressOptions(o => ({ ...o, maxHeight: e.target.value ? parseInt(e.target.value) : null }))}
                        placeholder="px"
                        className="input text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">输出文件夹</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={compressOptions.outputFolder}
                        readOnly
                        placeholder="选择输出文件夹"
                        className="input text-sm flex-1"
                      />
                      <button onClick={handleSelectOutputFolder} className="btn btn-secondary text-xs">
                        选择
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={handleCompress}
                    disabled={processing || !compressOptions.outputFolder}
                    className="w-full btn btn-primary"
                  >
                    {processing ? '处理中...' : '开始压缩'}
                  </button>
                </>
              )}

              {activeTab === 'convert' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">目标格式</label>
                    <select
                      value={convertOptions.format}
                      onChange={e => setConvertOptions(o => ({ ...o, format: e.target.value }))}
                      className="select text-sm"
                    >
                      <option value="jpg">JPEG</option>
                      <option value="png">PNG</option>
                      <option value="webp">WebP</option>
                      <option value="gif">GIF</option>
                      <option value="tiff">TIFF</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">
                      质量: {convertOptions.quality}%
                    </label>
                    <input
                      type="range"
                      value={convertOptions.quality}
                      onChange={e => setConvertOptions(o => ({ ...o, quality: parseInt(e.target.value) }))}
                      min="1"
                      max="100"
                      className="slider"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">输出文件夹</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={convertOptions.outputFolder}
                        readOnly
                        placeholder="选择输出文件夹"
                        className="input text-sm flex-1"
                      />
                      <button onClick={handleSelectOutputFolder} className="btn btn-secondary text-xs">
                        选择
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={handleConvert}
                    disabled={processing || !convertOptions.outputFolder}
                    className="w-full btn btn-primary"
                  >
                    {processing ? '处理中...' : '开始转换'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="p-4 border-b border-dark-700">
              <h3 className="text-sm font-medium text-white">处理结果</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {processing && (
                <div className="mb-4">
                  <div className="progress-bar">
                    <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}
              
              {results.length > 0 ? (
                <div className="space-y-2">
                  {results.map((result, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-md text-sm ${
                        result.success ? 'bg-emerald-500/10 border border-emerald-500/30' : 'bg-red-500/10 border border-red-500/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-medium ${result.success ? 'text-emerald-400' : 'text-red-400'}`}>
                          {result.success ? '✓' : '✕'}
                        </span>
                        <span className="text-gray-300 truncate ml-2">
                          {result.oldPath?.split('\\').pop() || result.sourcePath?.split('\\').pop()}
                        </span>
                      </div>
                      {result.newPath && (
                        <div className="text-xs text-gray-400 mt-1">
                          → {result.newPath.split('\\').pop()}
                        </div>
                      )}
                      {result.originalSize && result.compressedSize && (
                        <div className="text-xs text-gray-400 mt-1">
                          {formatFileSize(result.originalSize)} → {formatFileSize(result.compressedSize)}
                          <span className="text-emerald-400 ml-2">
                            -{Math.round((1 - result.compressedSize / result.originalSize) * 100)}%
                          </span>
                        </div>
                      )}
                      {result.error && (
                        <div className="text-xs text-red-400 mt-1">{result.error}</div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-gray-500">
                  <p>处理结果将显示在这里</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
