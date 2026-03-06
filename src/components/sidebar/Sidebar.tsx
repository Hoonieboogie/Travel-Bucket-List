'use client'

import { useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { usePlacesStore } from '@/store/placesStore'
import { PlaceCard } from './PlaceCard'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const t = useTranslations('sidebar')
  const locale = useLocale()
  const { places, filter, setFilter, setSelectedPlace } = usePlacesStore()
  const [tab, setTab] = useState<'places' | 'summary'>('places')

  // Country summary: { countryName -> { visited, bucket } }
  const countrySummary = places.reduce<Record<string, { visited: number; bucket: number }>>((acc, place) => {
    const country = locale === 'ko' ? place.country_ko : place.country_en
    if (!acc[country]) acc[country] = { visited: 0, bucket: 0 }
    acc[country][place.status]++
    return acc
  }, {})

  const summaryRows = Object.entries(countrySummary).sort(
    (a, b) => (b[1].visited + b[1].bucket) - (a[1].visited + a[1].bucket)
  )

  const filteredPlaces = places.filter((p) =>
    filter === 'all' ? true : p.status === filter
  )

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 bg-black/30 z-30 lg:hidden" onClick={onClose} />
      )}

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-[var(--panel-bg)] border-r border-[var(--border)] z-40 transform transition-transform duration-300 flex flex-col ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top tabs — fixed */}
        <div className="pt-16 px-4 pb-0 shrink-0">
          <div className="flex gap-1 bg-neutral-100 rounded-lg p-1">
            {(['places', 'summary'] as const).map((t_) => (
              <button
                key={t_}
                onClick={() => setTab(t_)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === t_ ? 'bg-white shadow-sm' : 'text-[var(--text-secondary)]'
                }`}
              >
                {t(t_)}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">

          {/* ── Places tab ── */}
          {tab === 'places' && (
            <>
              <div className="flex gap-1 bg-neutral-100 rounded-lg p-1">
                {(['all', 'visited', 'bucket'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      filter === f ? 'bg-white shadow-sm' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {t(f === 'all' ? 'all' : f === 'visited' ? 'visitedOnly' : 'bucketOnly')}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                {filteredPlaces.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)] text-center py-8">
                    {t('noPlaces')}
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
            </>
          )}

          {/* ── Summary tab ── */}
          {tab === 'summary' && (
            <>
              {summaryRows.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)] text-center py-8">
                  {t('noPlaces')}
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)]">
                      <th className="text-left py-2 font-medium text-[var(--text-secondary)] text-xs">
                        {t('country')}
                      </th>
                      <th className="text-center py-2 w-12 font-medium text-[var(--text-secondary)] text-xs">
                        👑
                      </th>
                      <th className="text-center py-2 w-12 font-medium text-[var(--text-secondary)] text-xs">
                        ⭐
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryRows.map(([country, counts]) => (
                      <tr key={country} className="border-b border-[var(--border)]/50 last:border-0">
                        <td className="py-2 text-[var(--text-primary)] truncate max-w-[160px]">
                          {country}
                        </td>
                        <td className="py-2 text-center text-[var(--text-secondary)] tabular-nums">
                          {counts.visited || '–'}
                        </td>
                        <td className="py-2 text-center text-[var(--text-secondary)] tabular-nums">
                          {counts.bucket || '–'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

        </div>
      </aside>
    </>
  )
}
