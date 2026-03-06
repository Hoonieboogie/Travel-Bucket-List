'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { usePlacesStore } from '@/store/placesStore'
import { MapView } from '@/components/map/MapView'
import { TopBar } from '@/components/layout/TopBar'
import { Sidebar } from '@/components/sidebar/Sidebar'
import { AddPlaceModal } from '@/components/place/AddPlaceModal'
import { PlacePopup } from '@/components/place/PlacePopup'
import { useTranslations } from 'next-intl'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

export default function HomePage() {
  const t = useTranslations('map')
  const { places, setPlaces, addPlace, removePlace, updatePlace, selectedPlace, setSelectedPlace } = usePlacesStore()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  useEffect(() => {
    async function loadPlaces() {
      const supabase = createClient()
      const { data } = await supabase.from('places').select('*').order('created_at', { ascending: false })
      if (data) setPlaces(data as Place[])
    }
    loadPlaces()
  }, [setPlaces])

  const handleAddPlace = useCallback(async (data: {
    city: { latitude: number; longitude: number }
    cityNameEn: string
    cityNameKo: string
    countryEn: string
    countryKo: string
    status: 'visited' | 'bucket'
    photos: File[]
    note: string
  }) => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: place, error } = await supabase.from('places').insert({
      user_id: user.id,
      city_name_en: data.cityNameEn,
      city_name_ko: data.cityNameKo,
      country_en: data.countryEn,
      country_ko: data.countryKo,
      latitude: data.city.latitude,
      longitude: data.city.longitude,
      status: data.status,
      note: data.note || null,
    } as never).select().single()

    if (error || !place) {
      console.error('[addPlace] insert failed:', error)
      return
    }

    if (data.photos.length > 0) {
      const formData = new FormData()
      formData.append('placeId', (place as Place).id)
      data.photos.forEach((photo) => formData.append('photos', photo))
      await fetch('/api/photos/upload', { method: 'POST', body: formData })
    }

    addPlace(place as Place)
  }, [addPlace])

  const handleDelete = useCallback(async (id: string) => {
    const supabase = createClient()
    await supabase.from('places').delete().eq('id', id)
    removePlace(id)
    setSelectedPlace(null)
  }, [removePlace, setSelectedPlace])

  const handleStatusChange = useCallback(async (id: string, status: 'visited' | 'bucket') => {
    const supabase = createClient()
    await supabase.from('places').update({ status } as never).eq('id', id)
    updatePlace(id, { status })
  }, [updatePlace])

  const handleNoteChange = useCallback(async (id: string, note: string) => {
    const supabase = createClient()
    await supabase.from('places').update({ note: note || null } as never).eq('id', id)
    updatePlace(id, { note: note || null })
  }, [updatePlace])

  const handleMarkerClick = useCallback((place: Place) => {
    setSelectedPlace(place)
  }, [setSelectedPlace])

  return (
    <div className="h-screen w-screen overflow-hidden">
      <TopBar onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="absolute inset-0 pt-14">
        <MapView places={places} onMarkerClick={handleMarkerClick} />
      </div>

      <button
        onClick={() => setModalOpen(true)}
        className="fixed bottom-6 right-6 z-30 w-14 h-14 rounded-full bg-[var(--accent)] text-white shadow-lg hover:shadow-xl hover:scale-105 transition-all flex items-center justify-center text-2xl font-light"
        aria-label={t('addPlace')}
      >
        +
      </button>

      <AddPlaceModal isOpen={modalOpen} onClose={() => setModalOpen(false)} onSubmit={handleAddPlace} />

      {selectedPlace && (
        <PlacePopup
          place={selectedPlace}
          onClose={() => setSelectedPlace(null)}
          onDelete={handleDelete}
          onStatusChange={handleStatusChange}
          onNoteChange={handleNoteChange}
        />
      )}
    </div>
  )
}
