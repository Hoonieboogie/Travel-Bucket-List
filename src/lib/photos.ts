const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024 // 5MB

export function validatePhoto(file: File): { valid: boolean; error?: string } {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { valid: false, error: 'Only JPEG, PNG, and WebP files are allowed' }
  }
  if (file.size > MAX_SIZE) {
    return { valid: false, error: 'File size exceeds 5MB' }
  }
  return { valid: true }
}
