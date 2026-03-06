import { describe, it, expect, beforeEach } from 'vitest'
import { usePlacesStore } from '../placesStore'

describe('placesStore', () => {
  beforeEach(() => {
    usePlacesStore.setState({ places: [], isLoading: false, filter: 'all', selectedPlace: null })
  })

  it('sets places', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'Seoul',
      city_name_ko: '서울',
      country_en: 'South Korea',
      country_ko: '대한민국',
      latitude: 37.5665,
      longitude: 126.978,
      status: 'visited' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().setPlaces([place])
    expect(usePlacesStore.getState().places).toHaveLength(1)
    expect(usePlacesStore.getState().places[0].city_name_en).toBe('Seoul')
  })

  it('adds a place', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'Tokyo',
      city_name_ko: '도쿄',
      country_en: 'Japan',
      country_ko: '일본',
      latitude: 35.6762,
      longitude: 139.6503,
      status: 'bucket' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().addPlace(place)
    expect(usePlacesStore.getState().places).toHaveLength(1)
  })

  it('removes a place', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'Paris',
      city_name_ko: '파리',
      country_en: 'France',
      country_ko: '프랑스',
      latitude: 48.8566,
      longitude: 2.3522,
      status: 'bucket' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().addPlace(place)
    usePlacesStore.getState().removePlace('1')
    expect(usePlacesStore.getState().places).toHaveLength(0)
  })

  it('updates a place status', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'London',
      city_name_ko: '런던',
      country_en: 'UK',
      country_ko: '영국',
      latitude: 51.5074,
      longitude: -0.1278,
      status: 'bucket' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().addPlace(place)
    usePlacesStore.getState().updatePlace('1', { status: 'visited' })
    expect(usePlacesStore.getState().places[0].status).toBe('visited')
  })

  it('sets filter', () => {
    usePlacesStore.getState().setFilter('visited')
    expect(usePlacesStore.getState().filter).toBe('visited')
  })

  it('sets selected place', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'Berlin',
      city_name_ko: '베를린',
      country_en: 'Germany',
      country_ko: '독일',
      latitude: 52.52,
      longitude: 13.405,
      status: 'visited' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().setSelectedPlace(place)
    expect(usePlacesStore.getState().selectedPlace?.city_name_en).toBe('Berlin')

    usePlacesStore.getState().setSelectedPlace(null)
    expect(usePlacesStore.getState().selectedPlace).toBeNull()
  })
})
