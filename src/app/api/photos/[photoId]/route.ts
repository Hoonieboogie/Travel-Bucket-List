import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ photoId: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { photoId } = await params

  // RLS policy ensures only the owner's photos are visible
  const { data: photo, error: selectError } = await supabase
    .from('photos')
    .select('storage_path')
    .eq('id', photoId)
    .single()

  // PGRST116 = "no rows returned" (legitimate not-found); any other error is a DB failure
  if (selectError && selectError.code !== 'PGRST116') {
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }
  if (!photo) {
    return NextResponse.json({ error: 'Photo not found' }, { status: 404 })
  }

  // Delete file from Supabase Storage
  const { error: storageError } = await supabase.storage
    .from('photos')
    .remove([(photo as { storage_path: string }).storage_path])

  if (storageError) {
    return NextResponse.json({ error: 'Storage error' }, { status: 500 })
  }

  // Delete DB row (RLS enforces ownership on delete too)
  const { error: deleteError } = await supabase
    .from('photos')
    .delete()
    .eq('id', photoId)

  if (deleteError) {
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
