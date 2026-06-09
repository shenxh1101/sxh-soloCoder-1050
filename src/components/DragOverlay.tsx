export default function DragOverlay() {
  return (
    <div className="drag-overlay">
      <div className="text-center">
        <div className="text-6xl mb-4">📁</div>
        <h3 className="text-2xl font-bold text-white mb-2">释放以导入文件夹</h3>
        <p className="text-lg text-primary-300">系统将自动扫描文件夹中的所有图片</p>
      </div>
    </div>
  )
}
