'use client'

import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { useTheme } from 'next-themes'
import { getMapStyle } from './mapStyles'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!

interface MapViewProps {
  places: Place[]
  onMarkerClick: (place: Place) => void
}

export function MapView({ places, onMarkerClick }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<mapboxgl.Map | null>(null)
  const { theme } = useTheme()

  useEffect(() => {
    if (!mapContainer.current || map.current) return

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: getMapStyle((theme as 'light' | 'dark') || 'light'),
      center: [0, 20],
      zoom: 2,
    })

    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right')

    return () => {
      map.current?.remove()
      map.current = null
    }
  }, [])

  // Update style on theme change
  useEffect(() => {
    if (map.current && theme) {
      map.current.setStyle(getMapStyle(theme as 'light' | 'dark'))
    }
  }, [theme])

  // Update markers/clusters when places change
  useEffect(() => {
    if (!map.current) return
    const m = map.current

    const addLayers = () => {
      // Remove existing source if present
      if (m.getSource('places')) {
        if (m.getLayer('clusters')) m.removeLayer('clusters')
        if (m.getLayer('cluster-count')) m.removeLayer('cluster-count')
        if (m.getLayer('unclustered-visited')) m.removeLayer('unclustered-visited')
        if (m.getLayer('unclustered-bucket')) m.removeLayer('unclustered-bucket')
        m.removeSource('places')
      }

      const geojson: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: places.map((place) => ({
          type: 'Feature' as const,
          geometry: {
            type: 'Point' as const,
            coordinates: [place.longitude, place.latitude],
          },
          properties: {
            id: place.id,
            status: place.status,
            city_name_en: place.city_name_en,
            city_name_ko: place.city_name_ko,
          },
        })),
      }

      m.addSource('places', {
        type: 'geojson',
        data: geojson,
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 50,
      })

      // Cluster circles
      m.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'places',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': theme === 'dark' ? '#f39c12' : '#e67e22',
          'circle-radius': ['step', ['get', 'point_count'], 20, 10, 30, 30, 40],
          'circle-opacity': 0.8,
        },
      })

      // Cluster count labels
      m.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'places',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': '{point_count_abbreviated}',
          'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
          'text-size': 14,
        },
        paint: {
          'text-color': '#ffffff',
        },
      })

      // Visited markers (crown)
      m.addLayer({
        id: 'unclustered-visited',
        type: 'symbol',
        source: 'places',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'status'], 'visited']],
        layout: {
          'text-field': '\u{1F451}',
          'text-size': 28,
          'text-allow-overlap': true,
        },
      })

      // Bucket markers (star)
      m.addLayer({
        id: 'unclustered-bucket',
        type: 'symbol',
        source: 'places',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'status'], 'bucket']],
        layout: {
          'text-field': '\u{2B50}',
          'text-size': 28,
          'text-allow-overlap': true,
        },
      })

      // Click on cluster to zoom in
      m.on('click', 'clusters', (e) => {
        const features = m.queryRenderedFeatures(e.point, { layers: ['clusters'] })
        const clusterId = features[0]?.properties?.cluster_id
        const source = m.getSource('places') as mapboxgl.GeoJSONSource
        source.getClusterExpansionZoom(clusterId, (err: any, zoom: any) => {
          if (err || zoom == null) return
          m.easeTo({
            center: (features[0].geometry as GeoJSON.Point).coordinates as [number, number],
            zoom,
          })
        })
      })

      // Click on markers
      const handleLayerClick = (layerId: string) => {
        m.on('click', layerId, (e) => {
          const feature = e.features?.[0]
          if (feature) {
            const place = places.find((p) => p.id === feature.properties?.id)
            if (place) onMarkerClick(place)
          }
        })
        m.on('mouseenter', layerId, () => { m.getCanvas().style.cursor = 'pointer' })
        m.on('mouseleave', layerId, () => { m.getCanvas().style.cursor = '' })
      }

      handleLayerClick('unclustered-visited')
      handleLayerClick('unclustered-bucket')
    }

    if (m.isStyleLoaded()) {
      addLayers()
    } else {
      m.once('style.load', addLayers)
    }
  }, [places, theme, onMarkerClick])

  return <div ref={mapContainer} className="w-full h-full" />
}
