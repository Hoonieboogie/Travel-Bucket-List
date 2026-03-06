import { rateLimit } from '../rateLimit'
import { describe, it, expect, vi } from 'vitest'

describe('rateLimit', () => {
  it('allows requests within limit', () => {
    expect(rateLimit('test-1', 3, 60000)).toBe(true)
    expect(rateLimit('test-1', 3, 60000)).toBe(true)
    expect(rateLimit('test-1', 3, 60000)).toBe(true)
  })

  it('blocks requests exceeding limit', () => {
    expect(rateLimit('test-2', 2, 60000)).toBe(true)
    expect(rateLimit('test-2', 2, 60000)).toBe(true)
    expect(rateLimit('test-2', 2, 60000)).toBe(false)
  })

  it('resets after window expires', () => {
    expect(rateLimit('test-3', 1, 100)).toBe(true)
    expect(rateLimit('test-3', 1, 100)).toBe(false)

    // Simulate time passing
    vi.useFakeTimers()
    vi.advanceTimersByTime(150)
    expect(rateLimit('test-3', 1, 100)).toBe(true)
    vi.useRealTimers()
  })

  it('tracks different keys independently', () => {
    expect(rateLimit('key-a', 1, 60000)).toBe(true)
    expect(rateLimit('key-b', 1, 60000)).toBe(true)
    expect(rateLimit('key-a', 1, 60000)).toBe(false)
    expect(rateLimit('key-b', 1, 60000)).toBe(false)
  })
})
