export function getMapStyle(theme: 'light' | 'dark'): string {
  return theme === 'light'
    ? 'mapbox://styles/mapbox/light-v11'
    : 'mapbox://styles/mapbox/dark-v11'
}
