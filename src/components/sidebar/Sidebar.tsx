'use client'

import { useTranslations } from 'next-intl'
import { usePlacesStore } from '@/store/placesStore'
import { PlaceCard } from './PlaceCard'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const t = useTranslations('sidebar')
  const { places, filter, setFilter, setSelectedPlace } = usePlacesStore()

  const filteredPlaces = places.filter((p) => {
    if (filter === 'all') return true
    return p.status === filter
  })

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-[var(--panel-bg)] border-r border-[var(--border)] z-40 transform transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 space-y-4 h-full overflow-y-auto pt-16">
          <h2 className="font-bold font-mono text-lg">{t('allPlaces')}</h2>

          <div className="flex gap-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg p-1">
            {(['all', 'visited', 'bucket'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  filter === f
                    ? 'bg-white dark:bg-neutral-700 shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {t(f === 'all' ? 'all' : f === 'visited' ? 'visitedOnly' : 'bucketOnly')}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            {filteredPlaces.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] text-center py-8">
                No places yet
              </p>
            ) : (
              filteredPlaces.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  onClick={() => setSelectedPlace(place)}
                />
              ))
            )}
          </div>
        </div>
      </aside>
    </>
  )
}
