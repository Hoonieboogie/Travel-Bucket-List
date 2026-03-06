import { create } from 'zustand'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

interface PlacesState {
  places: Place[]
  isLoading: boolean
  filter: 'all' | 'visited' | 'bucket'
  selectedPlace: Place | null
  setPlaces: (places: Place[]) => void
  addPlace: (place: Place) => void
  removePlace: (id: string) => void
  updatePlace: (id: string, updates: Partial<Place>) => void
  setFilter: (filter: 'all' | 'visited' | 'bucket') => void
  setSelectedPlace: (place: Place | null) => void
  setLoading: (loading: boolean) => void
}

export const usePlacesStore = create<PlacesState>((set) => ({
  places: [],
  isLoading: false,
  filter: 'all',
  selectedPlace: null,
  setPlaces: (places) => set({ places }),
  addPlace: (place) => set((state) => ({ places: [...state.places, place] })),
  removePlace: (id) => set((state) => ({ places: state.places.filter((p) => p.id !== id) })),
  updatePlace: (id, updates) =>
    set((state) => ({
      places: state.places.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    })),
  setFilter: (filter) => set({ filter }),
  setSelectedPlace: (place) => set({ selectedPlace: place }),
  setLoading: (isLoading) => set({ isLoading }),
}))
