'use client'

import { useCallback, useState } from 'react'
import { useTranslations } from 'next-intl'
import { validatePhoto } from '@/lib/photos'

interface PhotoUploaderProps {
  files: File[]
  onFilesChange: (files: File[]) => void
}

export function PhotoUploader({ files, onFilesChange }: PhotoUploaderProps) {
  const t = useTranslations('place')
  const [error, setError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const addFiles = useCallback((newFiles: FileList | null) => {
    if (!newFiles) return
    setError(null)

    const validFiles: File[] = []
    for (const file of Array.from(newFiles)) {
      const result = validatePhoto(file)
      if (!result.valid) {
        setError(result.error!)
        return
      }
      validFiles.push(file)
    }

    const total = files.length + validFiles.length
    if (total > 5) {
      setError(t('maxPhotos'))
      return
    }

    onFilesChange([...files, ...validFiles])
  }, [files, onFilesChange, t])

  const removeFile = (index: number) => {
    onFilesChange(files.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); addFiles(e.dataTransfer.files) }}
        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
          isDragging ? 'border-[var(--accent)] bg-orange-50 dark:bg-orange-950/20' : 'border-[var(--border)]'
        }`}
        onClick={() => document.getElementById('photo-input')?.click()}
      >
        <p className="text-[var(--text-secondary)] text-sm">{t('dragDrop')}</p>
        <p className="text-[var(--text-secondary)] text-xs mt-1">{t('maxPhotos')}</p>
        <input
          id="photo-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => addFiles(e.target.files)}
          className="hidden"
        />
      </div>

      {error && <p className="text-red-500 text-sm">{error}</p>}

      {files.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {files.map((file, i) => (
            <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden group">
              <img
                src={URL.createObjectURL(file)}
                alt=""
                className="w-full h-full object-cover"
              />
              <button
                onClick={(e) => { e.stopPropagation(); removeFile(i) }}
                className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                x
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
