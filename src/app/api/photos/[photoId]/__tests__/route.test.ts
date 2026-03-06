import { describe, it, expect, vi, beforeEach } from 'vitest'

// We mock the entire supabase server module before importing the route
const mockGetUser = vi.fn()
const mockSelect = vi.fn()
const mockSingle = vi.fn()
const mockRemove = vi.fn()
const mockDeleteFn = vi.fn()
const mockEq = vi.fn()

// The mock factory returns a consistent chain
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(() => ({
    auth: { getUser: mockGetUser },
    from: vi.fn(() => ({
      select: mockSelect.mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      single: mockSingle,
      delete: mockDeleteFn.mockReturnThis(),
    })),
    storage: {
      from: vi.fn(() => ({ remove: mockRemove })),
    },
  })),
}))

// Dynamic import AFTER mocks are registered
const { DELETE } = await import('../route')

function makeParams(photoId: string) {
  return { params: Promise.resolve({ photoId }) }
}

describe('DELETE /api/photos/[photoId]', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } })
    const res = await DELETE(new Request('http://localhost'), makeParams('any-id'))
    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('Unauthorized')
  })

  it('returns 404 when photo not found or not owned by user', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: null })
    const res = await DELETE(new Request('http://localhost'), makeParams('no-such-photo'))
    expect(res.status).toBe(404)
  })

  it('deletes photo from storage and DB, returns 200 with success:true', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: { storage_path: 'user-1/place-1/abc.jpg' } })
    mockRemove.mockResolvedValue({ error: null })
    // delete().eq() chain
    mockDeleteFn.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) })

    const res = await DELETE(new Request('http://localhost'), makeParams('photo-1'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(mockRemove).toHaveBeenCalledWith(['user-1/place-1/abc.jpg'])
  })
})
