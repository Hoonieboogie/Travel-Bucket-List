import { createClient } from '@/lib/supabase/server'
import { rateLimit } from '@/lib/rateLimit'
import { NextRequest, NextResponse } from 'next/server'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024
const MAX_PHOTOS_PER_PLACE = 6

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const clientIp = request.headers.get('x-forwarded-for') || 'unknown'
  if (!rateLimit(`upload:${clientIp}`, 20, 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const formData = await request.formData()
  const placeId = formData.get('placeId') as string
  const files = formData.getAll('photos') as File[]

  if (!placeId || files.length === 0) {
    return NextResponse.json({ error: 'Missing placeId or photos' }, { status: 400 })
  }

  // Verify place belongs to user
  const { data: place } = await supabase
    .from('places')
    .select('id')
    .eq('id', placeId)
    .eq('user_id', user.id)
    .single()

  if (!place) {
    return NextResponse.json({ error: 'Place not found' }, { status: 404 })
  }

  // Check existing photo count
  const { count } = await supabase
    .from('photos')
    .select('*', { count: 'exact', head: true })
    .eq('place_id', placeId)

  if ((count || 0) + files.length >= MAX_PHOTOS_PER_PLACE) {
    return NextResponse.json({ error: 'Maximum 6 photos per place' }, { status: 400 })
  }

  const uploadedPhotos = []

  for (let i = 0; i < files.length; i++) {
    const file = files[i]

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'File too large' }, { status: 400 })
    }

    const ext = file.name.split('.').pop()
    const storagePath = `${user.id}/${placeId}/${crypto.randomUUID()}.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('photos')
      .upload(storagePath, file, { contentType: file.type })

    if (uploadError) {
      return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
    }

    const { error: dbError } = await supabase.from('photos').insert({
      place_id: placeId,
      storage_path: storagePath,
      display_order: (count || 0) + i,
    } as never)

    if (dbError) {
      return NextResponse.json({ error: 'Database error' }, { status: 500 })
    }

    uploadedPhotos.push(storagePath)
  }

  return NextResponse.json({ paths: uploadedPhotos })
}
