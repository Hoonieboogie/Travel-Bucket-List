'use client'

import { useState, useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { buildGeocodingUrl, parseGeocodingResult, type GeocodingResult } from '@/lib/geocoding'

interface CitySearchProps {
  onSelect: (result: GeocodingResult) => void
}

export function CitySearch({ onSelect }: CitySearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeocodingResult[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const t = useTranslations('map')
  const debounceRef = useRef<NodeJS.Timeout>(undefined)
  const skipNextFetchRef = useRef(false)

  useEffect(() => {
    if (query.length < 2) {
      setResults([])
      return
    }

    clearTimeout(debounceRef.current)

    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false
      return
    }

    debounceRef.current = setTimeout(async () => {
      try {
        const url = buildGeocodingUrl(query)
        const res = await fetch(url)
        const data = await res.json()
        const parsed = data.features?.map((f: any) => parseGeocodingResult(f)) || []
        setResults(parsed)
        setIsOpen(true)
      } catch {
        setResults([])
      }
    }, 300)

    return () => clearTimeout(debounceRef.current)
  }, [query])

  return (
    <div className="relative w-full">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('searchPlaceholder')}
        className="w-full px-4 py-3 rounded-lg border border-[var(--border)] bg-[var(--panel-bg)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
      />
      {isOpen && results.length > 0 && (
        <ul className="absolute z-50 w-full mt-1 bg-[var(--panel-bg)] border border-[var(--border)] rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {results.map((result, i) => (
            <li key={i}>
              <button
                onClick={() => {
                  skipNextFetchRef.current = true
                  onSelect(result)
                  setQuery(result.cityName)
                  setIsOpen(false)
                }}
                className="w-full text-left px-4 py-3 hover:bg-neutral-100 transition-colors"
              >
                <span className="font-medium">{result.cityName}</span>
                <span className="text-sm text-[var(--text-secondary)] ml-2">{result.country}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
