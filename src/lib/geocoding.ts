const MAPBOX_GEOCODING_BASE = 'https://api.mapbox.com/geocoding/v5/mapbox.places'

export function buildGeocodingUrl(query: string, language: string): string {
  const encoded = encodeURIComponent(query)
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  return `${MAPBOX_GEOCODING_BASE}/${encoded}.json?access_token=${token}&types=place&language=${language}&limit=5`
}

export interface GeocodingResult {
  cityName: string
  country: string
  latitude: number
  longitude: number
}

export function parseGeocodingResult(feature: any): GeocodingResult {
  const countryContext = feature.context?.find((c: any) => c.id.startsWith('country'))
  return {
    cityName: feature.text,
    country: countryContext?.text || '',
    latitude: feature.center[1],
    longitude: feature.center[0],
  }
}
