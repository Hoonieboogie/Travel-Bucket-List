'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { CitySearch } from '@/components/search/CitySearch'
import { PhotoUploader } from './PhotoUploader'
import type { GeocodingResult } from '@/lib/geocoding'

interface AddPlaceModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: {
    city: GeocodingResult
    cityNameKo: string
    cityNameEn: string
    countryKo: string
    countryEn: string
    status: 'visited' | 'bucket'
    photos: File[]
    note: string
  }) => void
}

export function AddPlaceModal({ isOpen, onClose, onSubmit }: AddPlaceModalProps) {
  const t = useTranslations()
  const [selectedCity, setSelectedCity] = useState<GeocodingResult | null>(null)
  const [status, setStatus] = useState<'visited' | 'bucket'>('bucket')
  const [photos, setPhotos] = useState<File[]>([])
  const [note, setNote] = useState('')

  if (!isOpen) return null

  const handleSubmit = () => {
    if (!selectedCity) return
    onSubmit({
      city: selectedCity,
      cityNameEn: selectedCity.cityName,
      cityNameKo: selectedCity.cityName,
      countryEn: selectedCity.country,
      countryKo: selectedCity.country,
      status,
      photos,
      note,
    })
    setSelectedCity(null)
    setStatus('bucket')
    setPhotos([])
    setNote('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md mx-4 bg-[var(--panel-bg)] rounded-2xl shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-bold font-mono">{t('map.addPlace')}</h2>

        <CitySearch onSelect={setSelectedCity} />

        {selectedCity && (
          <p className="text-sm text-[var(--text-secondary)]">
            {selectedCity.cityName}, {selectedCity.country}
          </p>
        )}

        <div className="flex gap-2">
          <button
            onClick={() => setStatus('bucket')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              status === 'bucket'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-neutral-100 text-[var(--text-primary)]'
            }`}
          >
            {t('map.bucketList')}
          </button>
          <button
            onClick={() => setStatus('visited')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              status === 'visited'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-neutral-100 text-[var(--text-primary)]'
            }`}
          >
            {t('map.visited')}
          </button>
        </div>

        {status === 'visited' && (
          <PhotoUploader files={photos} onFilesChange={setPhotos} />
        )}

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            {t('place.note')}
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('place.notePlaceholder')}
            rows={3}
            className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] resize-none focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-lg border border-[var(--border)] text-sm font-medium hover:bg-neutral-100 transition-colors"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={!selectedCity}
            className="flex-1 py-2.5 rounded-lg bg-[var(--accent)] text-white text-sm font-medium disabled:opacity-50 hover:opacity-90 transition-opacity"
          >
            {t('common.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
