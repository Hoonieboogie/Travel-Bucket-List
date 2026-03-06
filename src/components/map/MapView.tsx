'use client'

import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!

const MAP_STYLE = 'mapbox://styles/mapbox/light-v11'

interface MapViewProps {
  places: Place[]
  onMarkerClick: (place: Place) => void
}

export function MapView({ places, onMarkerClick }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<mapboxgl.Map | null>(null)
  const markersRef = useRef<mapboxgl.Marker[]>([])
  const [mapReady, setMapReady] = useState(false)

  // Initialize map once
  useEffect(() => {
    if (!mapContainer.current || map.current) return

    const m = new mapboxgl.Map({
      container: mapContainer.current,
      style: MAP_STYLE,
      center: [0, 20],
      zoom: 2,
    })

    m.addControl(new mapboxgl.NavigationControl(), 'top-right')

    m.on('load', () => {
      map.current = m
      setMapReady(true)
    })

    return () => {
      m.remove()
      map.current = null
      setMapReady(false)
    }
  }, [])

  // Update markers when places change or map becomes ready
  useEffect(() => {
    if (!mapReady || !map.current) return

    // Remove old markers
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []

    // Add new markers
    places.forEach((place) => {
      const el = document.createElement('div')
      el.style.fontSize = '28px'
      el.style.cursor = 'pointer'
      el.style.lineHeight = '1'
      el.textContent = place.status === 'visited' ? '\u{1F451}' : '\u{2B50}'

      el.addEventListener('click', (e) => {
        e.stopPropagation()
        onMarkerClick(place)
      })

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([place.longitude, place.latitude])
        .addTo(map.current!)

      markersRef.current.push(marker)
    })
  }, [places, mapReady, onMarkerClick])

  return <div ref={mapContainer} className="w-full h-full" />
}
