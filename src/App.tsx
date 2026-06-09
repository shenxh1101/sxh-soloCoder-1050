import { useEffect, useState } from 'react'
import { useStore } from './store/useStore'
import Sidebar from './components/Sidebar'
import LibraryView from './components/LibraryView'
import BatchPanel from './components/BatchPanel'
import DuplicatesPanel from './components/DuplicatesPanel'
import PreviewModal from './components/PreviewModal'
import Toast from './components/Toast'
import DragOverlay from './components/DragOverlay'

function App() {
  const {
    activeView,
    setActiveView,
    loadData,
    showBatchPanel,
    showDuplicatesPanel,
    toasts,
    dismissToast
  } = useStore()

  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault()
      setIsDragging(true)
    }

    const handleDragLeave = (e: DragEvent) => {
      if (e.clientX === 0 && e.clientY === 0) {
        setIsDragging(false)
      }
    }

    const handleDrop = async (e: DragEvent) => {
      e.preventDefault()
      setIsDragging(false)

      const items = Array.from(e.dataTransfer?.items || [])
      const files = Array.from(e.dataTransfer?.files || [])
      const hasFolders = items.some(item => item.kind === 'file' && item.webkitGetAsEntry()?.isDirectory)
      
      if (hasFolders || files.length > 0) {
        for (const file of files) {
          const path = (file as any).path
          if (path) {
            await useStore.getState().importFolder(path)
          }
        }
      }
    }

    window.addEventListener('dragover', handleDragOver)
    window.addEventListener('dragleave', handleDragLeave)
    window.addEventListener('drop', handleDrop)

    return () => {
      window.removeEventListener('dragover', handleDragOver)
      window.removeEventListener('dragleave', handleDragLeave)
      window.removeEventListener('drop', handleDrop)
    }
  }, [])

  return (
    <div className="h-screen w-screen flex bg-dark-900 overflow-hidden">
      <Sidebar />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 bg-dark-800 border-b border-dark-700 flex items-center px-4 gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveView('library')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                activeView === 'library'
                  ? 'bg-primary-500 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-dark-700'
              }`}
            >
              素材库
            </button>
            <button
              onClick={() => setActiveView('batch')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                activeView === 'batch'
                  ? 'bg-primary-500 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-dark-700'
              }`}
            >
              批量处理
            </button>
            <button
              onClick={() => setActiveView('duplicates')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                activeView === 'duplicates'
                  ? 'bg-primary-500 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-dark-700'
              }`}
            >
              重复检查
            </button>
          </div>
          
          <div className="flex-1" />
          
          <div className="text-sm text-gray-400">
            共 {useStore.getState().assets.length} 张图片
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          {activeView === 'library' && <LibraryView />}
          {activeView === 'batch' && <BatchPanel />}
          {activeView === 'duplicates' && <DuplicatesPanel />}
        </div>
      </main>

      {showBatchPanel && <BatchPanel />}
      {showDuplicatesPanel && <DuplicatesPanel />}
      
      <PreviewModal />
      
      {toasts.map(toast => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => dismissToast(toast.id)}
        />
      ))}

      {isDragging && <DragOverlay />}
    </div>
  )
}

export default App
