import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ photoId: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { photoId } = await params

  // RLS policy on photos table ensures only the owner's photos are visible
  const { data: photo } = await supabase
    .from('photos')
    .select('storage_path')
    .eq('id', photoId)
    .single() as { data: { storage_path: string } | null }

  if (!photo) {
    return NextResponse.json({ error: 'Photo not found' }, { status: 404 })
  }

  // Delete file from Supabase Storage
  await supabase.storage.from('photos').remove([photo.storage_path])

  // Delete DB row (RLS enforces ownership on delete too)
  await supabase.from('photos').delete().eq('id', photoId)

  return NextResponse.json({ success: true })
}
