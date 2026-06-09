import { useStore } from '../store/useStore'
import { COLOR_PALETTE } from '../utils/format'

export default function FilterPanel() {
  const { filter, updateFilter, resetFilter, tags } = useStore()

  const handleColorToggle = (color: string) => {
    const colors = filter.colors.includes(color)
      ? filter.colors.filter(c => c !== color)
      : [...filter.colors, color]
    updateFilter({ colors })
  }

  const handleDimensionChange = (field: 'minWidth' | 'maxWidth' | 'minHeight' | 'maxHeight', value: string) => {
    const numValue = value === '' ? null : parseInt(value)
    updateFilter({ [field]: isNaN(numValue!) ? null : numValue })
  }

  const formats = ['jpg', 'png', 'gif', 'webp', 'bmp', 'tiff']

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">筛选条件</h3>
        <button
          onClick={resetFilter}
          className="text-xs text-primary-400 hover:text-primary-300"
        >
          重置
        </button>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-400 mb-2">搜索</label>
        <input
          type="text"
          value={filter.search}
          onChange={e => updateFilter({ search: e.target.value })}
          placeholder="按文件名搜索..."
          className="input text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-400 mb-2">主色调</label>
        <div className="grid grid-cols-8 gap-2">
          {COLOR_PALETTE.map(color => (
            <button
              key={color}
              onClick={() => handleColorToggle(color)}
              className={`color-swatch ${filter.colors.includes(color) ? 'active' : ''}`}
              style={{ backgroundColor: color }}
              title={color}
            />
          ))}
        </div>
        {filter.colors.length > 0 && (
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-gray-500">已选:</span>
            <div className="flex gap-1">
              {filter.colors.map(color => (
                <span
                  key={color}
                  className="w-4 h-4 rounded-full border border-dark-500"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            <button
              onClick={() => updateFilter({ colors: [] })}
              className="text-xs text-red-400 hover:text-red-300"
            >
              清除
            </button>
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-400 mb-2">尺寸范围</label>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="block text-xs text-gray-500 mb-1">最小宽度</label>
              <input
                type="number"
                value={filter.minWidth ?? ''}
                onChange={e => handleDimensionChange('minWidth', e.target.value)}
                placeholder="px"
                className="input text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-gray-500 mb-1">最大宽度</label>
              <input
                type="number"
                value={filter.maxWidth ?? ''}
                onChange={e => handleDimensionChange('maxWidth', e.target.value)}
                placeholder="px"
                className="input text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="block text-xs text-gray-500 mb-1">最小高度</label>
              <input
                type="number"
                value={filter.minHeight ?? ''}
                onChange={e => handleDimensionChange('minHeight', e.target.value)}
                placeholder="px"
                className="input text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-gray-500 mb-1">最大高度</label>
              <input
                type="number"
                value={filter.maxHeight ?? ''}
                onChange={e => handleDimensionChange('maxHeight', e.target.value)}
                placeholder="px"
                className="input text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            {[
              { label: '图标', w: 64, h: 64 },
              { label: '小图', w: 512, h: 512 },
              { label: '大图', w: 1920, h: 1080 },
              { label: '4K', w: 3840, h: 2160 }
            ].map(preset => (
              <button
                key={preset.label}
                onClick={() => updateFilter({ minWidth: preset.w, minHeight: preset.h })}
                className="flex-1 text-xs py-1 px-2 bg-dark-700 hover:bg-dark-600 rounded text-gray-300 transition-colors"
              >
                {preset.label}+
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-400 mb-2">格式</label>
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => updateFilter({ format: null })}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              filter.format === null
                ? 'bg-primary-500 text-white'
                : 'bg-dark-700 text-gray-400 hover:bg-dark-600'
            }`}
          >
            全部
          </button>
          {formats.map(fmt => (
            <button
              key={fmt}
              onClick={() => updateFilter({ format: filter.format === fmt ? null : fmt })}
              className={`px-3 py-1 rounded-full text-xs font-medium uppercase transition-colors ${
                filter.format === fmt
                  ? 'bg-primary-500 text-white'
                  : 'bg-dark-700 text-gray-400 hover:bg-dark-600'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-400 mb-2">排序</label>
        <div className="space-y-2">
          <select
            value={filter.sortBy}
            onChange={e => updateFilter({ sortBy: e.target.value as any })}
            className="select text-sm"
          >
            <option value="date">导入时间</option>
            <option value="name">文件名</option>
            <option value="size">文件大小</option>
            <option value="dimensions">分辨率</option>
          </select>
          <div className="flex gap-2">
            <button
              onClick={() => updateFilter({ sortOrder: 'asc' })}
              className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${
                filter.sortOrder === 'asc'
                  ? 'bg-primary-500 text-white'
                  : 'bg-dark-700 text-gray-400 hover:bg-dark-600'
              }`}
            >
              ↑ 升序
            </button>
            <button
              onClick={() => updateFilter({ sortOrder: 'desc' })}
              className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${
                filter.sortOrder === 'desc'
                  ? 'bg-primary-500 text-white'
                  : 'bg-dark-700 text-gray-400 hover:bg-dark-600'
              }`}
            >
              ↓ 降序
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
