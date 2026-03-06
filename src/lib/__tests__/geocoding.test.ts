import { buildGeocodingUrl, parseGeocodingResult } from '../geocoding'
import { describe, it, expect } from 'vitest'

describe('buildGeocodingUrl', () => {
  it('builds URL with language parameter', () => {
    const url = buildGeocodingUrl('Seoul', 'ko')
    expect(url).toContain('Seoul')
    expect(url).toContain('language=ko')
    expect(url).toContain('types=place')
  })

  it('encodes query parameter', () => {
    const url = buildGeocodingUrl('New York', 'en')
    expect(url).toContain('New%20York')
  })
})

describe('parseGeocodingResult', () => {
  it('extracts city data from Mapbox response feature', () => {
    const feature = {
      place_name: 'Seoul, South Korea',
      center: [126.978, 37.5665],
      text: 'Seoul',
      context: [{ id: 'country.1', text: 'South Korea', short_code: 'kr' }],
    }
    const result = parseGeocodingResult(feature)
    expect(result).toEqual({
      cityName: 'Seoul',
      country: 'South Korea',
      latitude: 37.5665,
      longitude: 126.978,
    })
  })
})
