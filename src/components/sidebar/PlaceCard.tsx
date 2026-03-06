'use client'

import { useLocale } from 'next-intl'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

interface PlaceCardProps {
  place: Place
  onClick: () => void
}

export function PlaceCard({ place, onClick }: PlaceCardProps) {
  const locale = useLocale()
  const cityName = locale === 'ko' ? place.city_name_ko : place.city_name_en
  const country = locale === 'ko' ? place.country_ko : place.country_en

  return (
    <button
      onClick={onClick}
      className="w-full text-left p-3 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors flex items-center gap-3"
    >
      <span className="text-xl">{place.status === 'visited' ? '\u{1F451}' : '\u{2B50}'}</span>
      <div>
        <p className="font-medium text-sm">{cityName}</p>
        <p className="text-xs text-[var(--text-secondary)]">{country}</p>
      </div>
    </button>
  )
}
