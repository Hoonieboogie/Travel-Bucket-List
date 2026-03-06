'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { validatePhoto } from '@/lib/photos'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

interface StoredPhoto {
  id: string
  url: string
}

const MAX_PHOTOS = 6

interface PlacePopupProps {
  place: Place
  onClose: () => void
  onDelete: (id: string) => void
  onStatusChange: (id: string, status: 'visited' | 'bucket') => void
}

export function PlacePopup({ place, onClose, onDelete, onStatusChange }: PlacePopupProps) {
  const t = useTranslations('place')
  const locale = useLocale()
  const [photos, setPhotos] = useState<StoredPhoto[]>([])
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const cityName = locale === 'ko' ? place.city_name_ko : place.city_name_en
  const country = locale === 'ko' ? place.country_ko : place.country_en

  const totalCount = photos.length + pendingFiles.length
  const canAddMore = totalCount < MAX_PHOTOS

  // Memoize blob URLs so they are not re-created on every render
  const pendingUrls = useMemo(
    () => pendingFiles.map((f) => URL.createObjectURL(f)),
    [pendingFiles]
  )

  // Revoke blob URLs when component unmounts or pendingFiles changes
  useEffect(() => {
    return () => {
      pendingUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [pendingUrls])

  const loadPhotos = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from('photos')
      .select('id, storage_path')
      .eq('place_id', place.id)
      .order('display_order')

    if (!data || data.length === 0) {
      setPhotos([])
      return
    }

    const stored = await Promise.all(
      (data as { id: string; storage_path: string }[]).map(async (photo) => {
        const { data: signed } = await supabase.storage
          .from('photos')
          .createSignedUrl(photo.storage_path, 3600)
        return { id: photo.id, url: signed?.signedUrl || '' }
      })
    )
    setPhotos(stored.filter((p) => p.url))
  }, [place.id])

  useEffect(() => {
    if (place.status === 'visited') {
      loadPhotos()
    }
  }, [place.id, place.status, loadPhotos])

  async function handleDeletePhoto(photoId: string) {
    setDeletingId(photoId)
    // Optimistic update
    const previous = photos
    setPhotos((prev) => prev.filter((p) => p.id !== photoId))

    const res = await fetch(`/api/photos/${photoId}`, { method: 'DELETE' })
    if (!res.ok) {
      // Rollback on failure
      setPhotos(previous)
    }
    setDeletingId(null)
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return
    setFileError(null)
    const incoming = Array.from(e.target.files)
    const remaining = MAX_PHOTOS - photos.length - pendingFiles.length

    const validFiles: File[] = []
    let hasInvalid = false
    for (const file of incoming) {
      const result = validatePhoto(file)
      if (!result.valid) {
        setFileError(result.error ?? 'Invalid file')
        hasInvalid = true
        break
      }
      validFiles.push(file)
    }

    if (!hasInvalid) {
      setPendingFiles((prev) => [...prev, ...validFiles.slice(0, remaining)])
    }
    e.target.value = ''
  }

  function removePending(index: number) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSavePhotos() {
    setSaveError(null)
    setIsSaving(true)
    try {
      const formData = new FormData()
      formData.append('placeId', place.id)
      pendingFiles.forEach((f) => formData.append('photos', f))
      const res = await fetch('/api/photos/upload', { method: 'POST', body: formData })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setSaveError(body.error ?? 'Upload failed')
        return
      }
      setPendingFiles([])
      await loadPhotos()
    } catch {
      setSaveError('Upload failed')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm mx-4 bg-[var(--panel-bg)] rounded-2xl shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg">
              {place.status === 'visited' ? '\u{1F451}' : '\u{2B50}'} {cityName}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">{country}</p>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Photo management — visited places only */}
        {place.status === 'visited' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t('photos')}
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                {totalCount} / {MAX_PHOTOS}
              </span>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {/* Saved photos */}
              {photos.map((photo) => (
                <div key={photo.id} className="relative flex-shrink-0">
                  <img
                    src={photo.url}
                    alt=""
                    className="w-20 h-20 rounded-lg object-cover"
                  />
                  <button
                    onClick={() => handleDeletePhoto(photo.id)}
                    disabled={deletingId === photo.id}
                    className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center disabled:opacity-40 transition-opacity"
                  >
                    ✕
                  </button>
                </div>
              ))}

              {/* Pending previews */}
              {pendingUrls.map((url, i) => (
                <div key={url} className="relative flex-shrink-0">
                  <img
                    src={url}
                    alt=""
                    className="w-20 h-20 rounded-lg object-cover opacity-60"
                  />
                  <button
                    onClick={() => removePending(i)}
                    className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center"
                  >
                    ✕
                  </button>
                </div>
              ))}

              {/* Add button */}
              {canAddMore && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-20 h-20 rounded-lg border-2 border-dashed border-[var(--border)] flex items-center justify-center flex-shrink-0 hover:border-[var(--accent)] transition-colors"
                >
                  <span className="text-2xl text-[var(--text-secondary)]">+</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />

            {fileError && <p className="text-red-500 text-xs">{fileError}</p>}
            {saveError && <p className="text-red-500 text-xs">{saveError}</p>}

            {/* Save button */}
            {pendingFiles.length > 0 && (
              <button
                onClick={handleSavePhotos}
                disabled={isSaving}
                className="w-full py-2 text-sm rounded-lg bg-[var(--accent)] text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {isSaving ? t('saving') : t('savePhotos')}
              </button>
            )}
          </div>
        )}

        {/* Status toggle + delete */}
        <div className="flex gap-2">
          <button
            onClick={() => {
              const newStatus = place.status === 'bucket' ? 'visited' : 'bucket'
              onStatusChange(place.id, newStatus)
              onClose()
            }}
            className="flex-1 py-2 text-sm rounded-lg bg-[var(--accent)] text-white hover:opacity-90 transition-opacity"
          >
            {place.status === 'bucket' ? t('markVisited') : t('markBucket')}
          </button>
          <button
            onClick={() => onDelete(place.id)}
            className="flex-1 py-2 text-sm rounded-lg border border-red-300 text-red-500 hover:bg-red-50 transition-colors"
          >
            {t('deletePlace')}
          </button>
        </div>
      </div>
    </div>
  )
}
