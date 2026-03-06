import { validatePhoto } from '../photos'
import { describe, it, expect } from 'vitest'

describe('validatePhoto', () => {
  it('accepts valid JPEG file', () => {
    const file = new File([''], 'photo.jpg', { type: 'image/jpeg' })
    Object.defineProperty(file, 'size', { value: 1024 * 1024 })
    expect(validatePhoto(file)).toEqual({ valid: true })
  })

  it('rejects files over 5MB', () => {
    const file = new File([''], 'photo.jpg', { type: 'image/jpeg' })
    Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 })
    expect(validatePhoto(file)).toEqual({ valid: false, error: 'File size exceeds 5MB' })
  })

  it('rejects invalid file types', () => {
    const file = new File([''], 'doc.pdf', { type: 'application/pdf' })
    Object.defineProperty(file, 'size', { value: 1024 })
    expect(validatePhoto(file)).toEqual({ valid: false, error: 'Only JPEG, PNG, and WebP files are allowed' })
  })

  it('accepts PNG and WebP', () => {
    const png = new File([''], 'photo.png', { type: 'image/png' })
    Object.defineProperty(png, 'size', { value: 1024 })
    expect(validatePhoto(png)).toEqual({ valid: true })

    const webp = new File([''], 'photo.webp', { type: 'image/webp' })
    Object.defineProperty(webp, 'size', { value: 1024 })
    expect(validatePhoto(webp)).toEqual({ valid: true })
  })
})
