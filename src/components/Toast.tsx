import { useEffect } from 'react'

interface ToastProps {
  message: string
  type: 'success' | 'error' | 'info'
  onClose: () => void
}

export default function Toast({ message, type, onClose }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000)
    return () => clearTimeout(timer)
  }, [onClose])

  const colors = {
    success: 'bg-emerald-500',
    error: 'bg-red-500',
    info: 'bg-blue-500'
  }

  const icons = {
    success: '✓',
    error: '✕',
    info: 'ℹ'
  }

  return (
    <div className="toast flex items-center gap-3 min-w-[280px]">
      <span
        className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-sm font-bold ${colors[type]}`}
      >
        {icons[type]}
      </span>
      <span className="text-sm flex-1">{message}</span>
      <button
        onClick={onClose}
        className="text-gray-400 hover:text-white text-lg leading-none"
      >
        ×
      </button>
    </div>
  )
}
