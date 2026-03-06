'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

interface PlacePopupProps {
  place: Place
  onClose: () => void
  onDelete: (id: string) => void
  onStatusChange: (id: string, status: 'visited' | 'bucket') => void
}

export function PlacePopup({ place, onClose, onDelete, onStatusChange }: PlacePopupProps) {
  const t = useTranslations('place')
  const locale = useLocale()
  const [photos, setPhotos] = useState<string[]>([])
  const cityName = locale === 'ko' ? place.city_name_ko : place.city_name_en
  const country = locale === 'ko' ? place.country_ko : place.country_en

  useEffect(() => {
    async function loadPhotos() {
      const supabase = createClient()
      const { data } = await supabase
        .from('photos')
        .select('storage_path')
        .eq('place_id', place.id)
        .order('display_order')

      if (data && data.length > 0) {
        const urls = await Promise.all(
          (data as { storage_path: string }[]).map(async (photo) => {
            const { data: signedUrl } = await supabase.storage
              .from('photos')
              .createSignedUrl(photo.storage_path, 3600)
            return signedUrl?.signedUrl || ''
          })
        )
        setPhotos(urls.filter(Boolean))
      }
    }
    loadPhotos()
  }, [place.id])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-sm mx-4 bg-[var(--panel-bg)] rounded-2xl shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg">
              {place.status === 'visited' ? '\u{1F451}' : '\u{2B50}'} {cityName}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">{country}</p>
          </div>
          <button onClick={onClose} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {photos.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            {photos.map((url, i) => (
              <img key={i} src={url} alt="" className="w-24 h-24 rounded-lg object-cover flex-shrink-0" />
            ))}
          </div>
        )}

        <div className="flex gap-2">
          {place.status === 'bucket' && (
            <button
              onClick={() => onStatusChange(place.id, 'visited')}
              className="flex-1 py-2 text-sm rounded-lg bg-[var(--accent)] text-white hover:opacity-90 transition-opacity"
            >
              {t('editPlace')}
            </button>
          )}
          <button
            onClick={() => onDelete(place.id)}
            className="flex-1 py-2 text-sm rounded-lg border border-red-300 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
          >
            {t('deletePlace')}
          </button>
        </div>
      </div>
    </div>
  )
}
