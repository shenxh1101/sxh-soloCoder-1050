import { useState } from 'react'
import { useStore } from '../store/useStore'
import { TAG_COLORS, getContrastColor, truncateString, isElectron, getElectronAPI } from '../utils/format'
import type { Tag } from '../types'

export default function Sidebar() {
  const {
    folders,
    tags,
    recentItems,
    importFolder,
    filter,
    updateFilter,
    addTag,
    deleteTag,
    assets,
    showToast
  } = useStore()

  const [showAddTag, setShowAddTag] = useState(false)
  const [newTagName, setNewTagName] = useState('')
  const [selectedColor, setSelectedColor] = useState(TAG_COLORS[0])
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null)
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set())
  const [expandedTags, setExpandedTags] = useState<Set<string>>(new Set())
  const [contextTagId, setContextTagId] = useState<string | null>(null)

  const handleSelectFolder = async () => {
    if (!isElectron()) {
      showToast('请在 Electron 客户端中使用此功能', 'error')
      return
    }
    const path = await getElectronAPI().folder.select()
    if (path) {
      await importFolder(path)
    }
  }

  const toggleFolder = (id: string) => {
    const newExpanded = new Set(expandedFolders)
    if (newExpanded.has(id)) {
      newExpanded.delete(id)
    } else {
      newExpanded.add(id)
    }
    setExpandedFolders(newExpanded)
  }

  const toggleTag = (id: string) => {
    const newExpanded = new Set(expandedTags)
    if (newExpanded.has(id)) {
      newExpanded.delete(id)
    } else {
      newExpanded.add(id)
    }
    setExpandedTags(newExpanded)
  }

  const handleAddTag = async () => {
    if (newTagName.trim()) {
      await addTag(newTagName.trim(), selectedParentId, selectedColor)
      if (selectedParentId) {
        setExpandedTags(prev => new Set(prev).add(selectedParentId))
      }
      setNewTagName('')
      setSelectedParentId(null)
      setShowAddTag(false)
      setContextTagId(null)
    }
  }

  const handleAddChildTag = (parentId: string) => {
    setSelectedParentId(parentId)
    setNewTagName('')
    setSelectedColor(TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)])
    setShowAddTag(true)
    setContextTagId(parentId)
  }

  const openAddTagForm = () => {
    setSelectedParentId(null)
    setNewTagName('')
    setSelectedColor(TAG_COLORS[0])
    setShowAddTag(true)
    setContextTagId(null)
  }

  const getChildTags = (parentId: string | null): Tag[] => {
    return tags.filter(t => t.parentId === parentId)
  }

  const getFolderCount = (folderId: string) => {
    return assets.filter(a => a.folderId === folderId).length
  }

  const getTagCount = (tagId: string) => {
    return assets.filter(a => a.tags.includes(tagId)).length
  }

  const renderTagTree = (parentId: string | null, depth: number = 0) => {
    const childTags = getChildTags(parentId)
    return childTags.map(tag => {
      const hasChildren = tags.some(t => t.parentId === tag.id)
      const isExpanded = expandedTags.has(tag.id)
      const isSelected = filter.tags.includes(tag.id)

      return (
        <div key={tag.id}>
          <div
            className={`flex items-center gap-2 px-3 py-2 cursor-pointer text-sm transition-colors group ${
              isSelected ? 'bg-primary-500/20 text-white' : 'hover:bg-dark-700 text-gray-300'
            }`}
            style={{ paddingLeft: `${depth * 16 + 12}px` }}
            onClick={() => {
              if (hasChildren) {
                toggleTag(tag.id)
              }
              const newTags = isSelected
                ? filter.tags.filter(t => t !== tag.id)
                : [...filter.tags, tag.id]
              updateFilter({ tags: newTags })
            }}
          >
            {hasChildren && (
              <span className="w-4 text-gray-500">
                {isExpanded ? '▼' : '▶'}
              </span>
            )}
            {!hasChildren && <span className="w-4" />}
            <span
              className="w-3 h-3 rounded-full flex-shrink-0"
              style={{ backgroundColor: tag.color }}
            />
            <span className="flex-1 truncate">{tag.name}</span>
            <span className="text-xs text-gray-500">{getTagCount(tag.id)}</span>
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleAddChildTag(tag.id)
              }}
              className="opacity-0 group-hover:opacity-100 text-xs text-gray-500 hover:text-primary-400 transition-opacity px-1"
              title="添加子标签"
            >
              +
            </button>
          </div>
          {hasChildren && isExpanded && renderTagTree(tag.id, depth + 1)}
        </div>
      )
    })
  }

  return (
    <aside className="w-64 bg-dark-850 border-r border-dark-700 flex flex-col overflow-hidden">
      <div className="p-4 border-b border-dark-700">
        <h1 className="text-lg font-bold text-white flex items-center gap-2">
          <span className="text-2xl">🖼️</span>
          素材管理器
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-3">
          <button
            onClick={handleSelectFolder}
            className="w-full btn btn-primary"
          >
            <span>📁</span>
            导入文件夹
          </button>
        </div>

        <div className="px-3 py-2">
          <div
            className={`flex items-center gap-2 px-3 py-2 cursor-pointer text-sm rounded-md transition-colors ${
              filter.isFavorite === true
                ? 'bg-primary-500/20 text-white'
                : 'hover:bg-dark-700 text-gray-300'
            }`}
            onClick={() => updateFilter({ isFavorite: filter.isFavorite === true ? null : true })}
          >
            <span>⭐</span>
            <span className="flex-1">收藏夹</span>
            <span className="text-xs text-gray-500">
              {assets.filter(a => a.isFavorite).length}
            </span>
          </div>
        </div>

        <div className="px-3 py-2">
          <div className="flex items-center justify-between px-3 py-1 mb-1">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              文件夹
            </h3>
          </div>
          
          <div
            className={`flex items-center gap-2 px-3 py-2 cursor-pointer text-sm rounded-md transition-colors ${
              filter.folderId === null && filter.isFavorite !== true
                ? 'bg-primary-500/20 text-white'
                : 'hover:bg-dark-700 text-gray-300'
            }`}
            onClick={() => updateFilter({ folderId: null, isFavorite: null })}
          >
            <span>📂</span>
            <span className="flex-1">全部图片</span>
            <span className="text-xs text-gray-500">{assets.length}</span>
          </div>

          {folders.map(folder => (
            <div
              key={folder.id}
              className={`flex items-center gap-2 px-3 py-2 cursor-pointer text-sm rounded-md transition-colors ${
                filter.folderId === folder.id
                  ? 'bg-primary-500/20 text-white'
                  : 'hover:bg-dark-700 text-gray-300'
              }`}
              onClick={() => {
                toggleFolder(folder.id)
                updateFilter({ folderId: filter.folderId === folder.id ? null : folder.id })
              }}
            >
              <span>📁</span>
              <span className="flex-1 truncate" title={folder.path}>
                {truncateString(folder.name, 18)}
              </span>
              <span className="text-xs text-gray-500">{getFolderCount(folder.id)}</span>
            </div>
          ))}
        </div>

        <div className="divider" />

        <div className="px-3 py-2">
          <div className="flex items-center justify-between px-3 py-1 mb-1">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              标签
            </h3>
            <button
              onClick={openAddTagForm}
              className="text-xs text-primary-400 hover:text-primary-300"
            >
              + 添加
            </button>
          </div>

          {showAddTag && (
            <div className="p-3 bg-dark-800 rounded-md mb-2 border border-dark-600">
              <input
                type="text"
                value={newTagName}
                onChange={e => setNewTagName(e.target.value)}
                placeholder="标签名称"
                className="input mb-2 text-sm"
                autoFocus
                onKeyDown={e => {
                  if (e.key === 'Enter') handleAddTag()
                  if (e.key === 'Escape') setShowAddTag(false)
                }}
              />
              <div className="mb-2">
                <label className="text-xs text-gray-400 mb-1 block">父级标签</label>
                <select
                  value={selectedParentId || ''}
                  onChange={e => setSelectedParentId(e.target.value || null)}
                  className="input text-sm w-full"
                >
                  <option value="">无（根级别）</option>
                  {tags.map(tag => (
                    <option key={tag.id} value={tag.id}>
                      {tag.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-1 mb-2">
                {TAG_COLORS.map(color => (
                  <button
                    key={color}
                    onClick={() => setSelectedColor(color)}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      selectedColor === color ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={handleAddTag} className="btn btn-primary flex-1 text-xs py-1">
                  {selectedParentId ? '添加子标签' : '添加标签'}
                </button>
                <button
                  onClick={() => {
                    setShowAddTag(false)
                    setSelectedParentId(null)
                    setContextTagId(null)
                  }}
                  className="btn btn-secondary text-xs py-1"
                >
                  取消
                </button>
              </div>
            </div>
          )}

          <div className="space-y-0.5">
            {renderTagTree(null)}
          </div>

          {tags.length === 0 && (
            <div className="text-center text-gray-500 text-sm py-4">
              暂无标签，点击添加
            </div>
          )}
        </div>

        <div className="divider" />

        <div className="px-3 py-2">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-3 py-1 mb-1">
            最近使用
          </h3>
          {recentItems.slice(0, 8).map(item => {
            const asset = assets.find(a => a.id === item.assetId)
            if (!asset) return null
            return (
              <div
                key={item.assetId}
                className="flex items-center gap-2 px-3 py-2 cursor-pointer text-sm hover:bg-dark-700 rounded-md transition-colors"
                onClick={async () => {
                  await useStore.getState().setPreviewAsset(asset.id)
                }}
              >
                <img
                  src={`file://${asset.thumbnailPath}`}
                  alt=""
                  className="w-8 h-8 rounded object-cover"
                />
                <span className="flex-1 truncate text-gray-300">
                  {truncateString(asset.fileName, 15)}
                </span>
              </div>
            )
          })}
          {recentItems.length === 0 && (
            <div className="text-center text-gray-500 text-sm py-4">
              暂无最近使用
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
