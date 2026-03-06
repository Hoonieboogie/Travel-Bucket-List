import { getMapStyle } from '../mapStyles'
import { describe, it, expect } from 'vitest'

describe('getMapStyle', () => {
  it('returns light style URL for light theme', () => {
    expect(getMapStyle('light')).toBe('mapbox://styles/mapbox/light-v11')
  })

  it('returns dark style URL for dark theme', () => {
    expect(getMapStyle('dark')).toBe('mapbox://styles/mapbox/dark-v11')
  })
})
