import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockGetUser = vi.fn()
const mockSelect = vi.fn()
const mockSingle = vi.fn()
const mockRemove = vi.fn()
const mockDeleteFn = vi.fn()
const mockEq = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(() => ({
    auth: { getUser: mockGetUser },
    from: vi.fn(() => ({
      select: mockSelect.mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      single: mockSingle,
      delete: mockDeleteFn,
    })),
    storage: {
      from: vi.fn(() => ({ remove: mockRemove })),
    },
  })),
}))

const { DELETE } = await import('../route')

function makeParams(photoId: string) {
  return { params: Promise.resolve({ photoId }) }
}

describe('DELETE /api/photos/[photoId]', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Default: delete().eq() chain returns no error
    mockDeleteFn.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) })
  })

  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } })
    const res = await DELETE(new Request('http://localhost') as any, makeParams('any-id'))
    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('Unauthorized')
  })

  it('returns 404 when photo not found', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: null, error: { code: 'PGRST116' } })
    const res = await DELETE(new Request('http://localhost') as any, makeParams('no-such-photo'))
    expect(res.status).toBe(404)
    const body = await res.json()
    expect(body.error).toBe('Photo not found')
  })

  it('returns 500 when DB select fails with unexpected error', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: null, error: { code: 'UNEXPECTED' } })
    const res = await DELETE(new Request('http://localhost') as any, makeParams('photo-1'))
    expect(res.status).toBe(500)
  })

  it('returns 500 when storage.remove fails', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: { storage_path: 'user-1/p1/abc.jpg' }, error: null })
    mockRemove.mockResolvedValue({ error: { message: 'storage error' } })
    const res = await DELETE(new Request('http://localhost') as any, makeParams('photo-1'))
    expect(res.status).toBe(500)
  })

  it('returns 500 when DB delete fails', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: { storage_path: 'user-1/p1/abc.jpg' }, error: null })
    mockRemove.mockResolvedValue({ error: null })
    mockDeleteFn.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: { message: 'db error' } }) })
    const res = await DELETE(new Request('http://localhost') as any, makeParams('photo-1'))
    expect(res.status).toBe(500)
  })

  it('deletes from storage and DB, returns 200 success', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: { storage_path: 'user-1/p1/abc.jpg' }, error: null })
    mockRemove.mockResolvedValue({ error: null })
    mockDeleteFn.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) })
    const res = await DELETE(new Request('http://localhost') as any, makeParams('photo-1'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(mockRemove).toHaveBeenCalledWith(['user-1/p1/abc.jpg'])
  })
})
