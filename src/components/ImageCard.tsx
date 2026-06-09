import { useStore } from '../store/useStore'
import { formatFileSize, truncateString, getContrastColor } from '../utils/format'
import type { ImageAsset } from '../types'

interface ImageCardProps {
  asset: ImageAsset
  isSelected: boolean
  onSelect: (e: React.MouseEvent) => void
  onDoubleClick: () => void
  onContextMenu: (e: React.MouseEvent) => void
}

export default function ImageCard({ asset, isSelected, onSelect, onDoubleClick, onContextMenu }: ImageCardProps) {
  const { tags } = useStore()

  const assetTags = asset.tags
    .map(tagId => tags.find(t => t.id === tagId))
    .filter(Boolean)

  return (
    <div
      className={`card cursor-pointer transition-all duration-200 group ${
        isSelected
          ? 'ring-2 ring-primary-500 ring-offset-2 ring-offset-dark-900'
          : 'hover:ring-1 hover:ring-dark-500'
      }`}
      onClick={onSelect}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
    >
      <div className="thumbnail-container">
        <img
          src={`file://${asset.thumbnailPath}`}
          alt={asset.fileName}
          loading="lazy"
          onError={(e) => {
            ;(e.target as HTMLImageElement).src = `file://${asset.filePath}`
          }}
        />
        
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        
        <div className="absolute top-2 left-2 right-2 flex items-start justify-between opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="flex flex-wrap gap-0.5">
            {assetTags.slice(0, 3).map(tag => tag && (
              <span
                key={tag.id}
                className="px-1.5 py-0.5 rounded text-[10px] font-medium"
                style={{
                  backgroundColor: tag.color,
                  color: getContrastColor(tag.color)
                }}
              >
                {tag.name}
              </span>
            ))}
          </div>
          
          {asset.isFavorite && (
            <span className="text-yellow-400 text-lg">⭐</span>
          )}
        </div>

        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-xs text-white/90 opacity-0 group-hover:opacity-100 transition-opacity">
          <span>{asset.width}×{asset.height}</span>
          <span>{formatFileSize(asset.fileSize)}</span>
        </div>

        {isSelected && (
          <div className="absolute top-2 right-2 w-5 h-5 bg-primary-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
            ✓
          </div>
        )}
      </div>

      <div className="p-2">
        <p className="text-xs text-gray-300 truncate" title={asset.fileName}>
          {truncateString(asset.fileName, 25)}
        </p>
        <div className="flex items-center gap-1 mt-1">
          {asset.dominantColors.slice(0, 5).map((color, i) => (
            <div
              key={i}
              className="w-3 h-3 rounded-full border border-dark-600"
              style={{ backgroundColor: color }}
            />
          ))}
          <span className="ml-auto text-[10px] text-gray-500 uppercase">
            {asset.format}
          </span>
        </div>
      </div>
    </div>
  )
}
