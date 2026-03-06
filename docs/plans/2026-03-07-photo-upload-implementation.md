# Photo Upload Feature Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Allow users to add (up to 6) and delete photos on existing visited places directly from the PlacePopup.

**Architecture:** Bump the photo limit from 5→6 everywhere (DB trigger, API, frontend). Add a `DELETE /api/photos/[photoId]` route protected by Supabase RLS. Extend `PlacePopup` with a photo management section: existing photos show ✕ delete buttons; a "+" tile opens the file picker for new photos; a Save button uploads pending files.

**Tech Stack:** Next.js 15 App Router, Supabase (Postgres RLS + Storage), Tailwind CSS, Vitest, next-intl

---

### Task 1: Bump photo limit to 6 in i18n, frontend, and API

**Files:**
- Modify: `src/messages/en.json`
- Modify: `src/messages/ko.json`
- Modify: `src/components/place/PhotoUploader.tsx`
- Modify: `src/app/api/photos/upload/route.ts`

**Step 1: Update English translations**

In `src/messages/en.json`, update the `place` section:

```json
"place": {
  "uploadPhotos": "Upload Photos",
  "maxPhotos": "Up to 6 photos (max 5MB each)",
  "dragDrop": "Drag & drop or click to upload",
  "defaultImage": "Default city image",
  "deletePlace": "Delete Place",
  "editPlace": "Edit Place",
  "markVisited": "Mark as Visited",
  "markBucket": "Move to Bucket List",
  "photos": "Photos",
  "savePhotos": "Save Photos",
  "saving": "Saving..."
}
```

**Step 2: Update Korean translations**

In `src/messages/ko.json`, update the `place` section:

```json
"place": {
  "uploadPhotos": "사진 업로드",
  "maxPhotos": "최대 6장 (각 5MB 이하)",
  "dragDrop": "드래그 앤 드롭 또는 클릭하여 업로드",
  "defaultImage": "기본 도시 이미지",
  "deletePlace": "장소 삭제",
  "editPlace": "장소 수정",
  "markVisited": "방문 완료로 변경",
  "markBucket": "버킷 리스트로 이동",
  "photos": "사진",
  "savePhotos": "사진 저장",
  "saving": "저장 중..."
}
```

**Step 3: Bump PhotoUploader max from 5 to 6**

In `src/components/place/PhotoUploader.tsx`, change line 32:

```typescript
// Before:
if (total > 5) {
// After:
if (total > 6) {
```

**Step 4: Bump upload API constant**

In `src/app/api/photos/upload/route.ts`, change lines 7 and 49:

```typescript
// Line 7 - change:
const MAX_PHOTOS_PER_PLACE = 6

// Line 49 - change:
return NextResponse.json({ error: 'Maximum 6 photos per place' }, { status: 400 })
```

**Step 5: Verify build passes**

```bash
npx tsc --noEmit
```
Expected: no errors

**Step 6: Commit**

```bash
git add src/messages/en.json src/messages/ko.json src/components/place/PhotoUploader.tsx src/app/api/photos/upload/route.ts
git commit -m "feat: bump photo limit to 6 in API, frontend, and translations"
```

---

### Task 2: DB migration — update photo limit trigger

**Files:**
- Create: `supabase/migrations/002_photo_limit_6.sql`

**Step 1: Create the migration file**

```sql
-- Update photo limit trigger from 5 to 6
create or replace function public.check_photo_limit()
returns trigger as $$
begin
  if (select count(*) from public.photos where place_id = new.place_id) >= 6 then
    raise exception 'Maximum 6 photos per place';
  end if;
  return new;
end;
$$ language plpgsql;
```

**Step 2: Apply the migration in Supabase**

Go to Supabase Dashboard → SQL Editor → paste the SQL above → Run.

**Step 3: Commit**

```bash
git add supabase/migrations/002_photo_limit_6.sql
git commit -m "feat: update DB photo limit trigger to 6"
```

---

### Task 3: Add DELETE photo API route

**Files:**
- Create: `src/app/api/photos/[photoId]/route.ts`
- Create: `src/app/api/photos/[photoId]/__tests__/route.test.ts`

**Step 1: Write the failing test**

Create `src/app/api/photos/[photoId]/__tests__/route.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockGetUser = vi.fn()
const mockSelect = vi.fn()
const mockSingle = vi.fn()
const mockRemove = vi.fn()
const mockDelete = vi.fn()
const mockEq = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(() => ({
    auth: { getUser: mockGetUser },
    from: vi.fn(() => ({
      select: mockSelect.mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      single: mockSingle,
      delete: mockDelete.mockReturnThis(),
    })),
    storage: {
      from: vi.fn(() => ({ remove: mockRemove })),
    },
  })),
}))

// Import AFTER mock is set up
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

    const res = await DELETE(new Request('http://localhost'), makeParams('abc'))
    expect(res.status).toBe(401)
  })

  it('returns 404 when photo not found or not owned', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: null })

    const res = await DELETE(new Request('http://localhost'), makeParams('photo-1'))
    expect(res.status).toBe(404)
  })

  it('deletes photo from storage and DB and returns 200', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    mockSingle.mockResolvedValue({ data: { storage_path: 'user-1/place-1/abc.jpg' } })
    mockRemove.mockResolvedValue({ error: null })
    mockDelete.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) })

    const res = await DELETE(new Request('http://localhost'), makeParams('photo-1'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(mockRemove).toHaveBeenCalledWith(['user-1/place-1/abc.jpg'])
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/app/api/photos/\[photoId\]/__tests__/route.test.ts
```
Expected: FAIL — module not found

**Step 3: Create the DELETE route**

Create `src/app/api/photos/[photoId]/route.ts`:

```typescript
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

  // RLS policy on photos table ensures only the owner's photos are returned
  const { data: photo } = await supabase
    .from('photos')
    .select('storage_path')
    .eq('id', photoId)
    .single()

  if (!photo) {
    return NextResponse.json({ error: 'Photo not found' }, { status: 404 })
  }

  // Delete file from Supabase Storage
  await supabase.storage.from('photos').remove([photo.storage_path])

  // Delete DB row (RLS enforces ownership on delete too)
  await supabase.from('photos').delete().eq('id', photoId)

  return NextResponse.json({ success: true })
}
```

**Step 4: Run test to verify it passes**

```bash
npx vitest run src/app/api/photos/\[photoId\]/__tests__/route.test.ts
```
Expected: 3 tests PASS

**Step 5: Run all tests to check for regressions**

```bash
npx vitest run
```
Expected: 25 tests pass across 8 files

**Step 6: Commit**

```bash
git add src/app/api/photos/
git commit -m "feat: add DELETE /api/photos/[photoId] route with tests"
```

---

### Task 4: Update PlacePopup with photo management UI

**Files:**
- Modify: `src/components/place/PlacePopup.tsx`

**Step 1: Replace the full PlacePopup component**

Replace the entire contents of `src/components/place/PlacePopup.tsx` with:

```typescript
'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { validatePhoto } from '@/lib/photos'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

interface StoredPhoto {
  id: string
  url: string
}

const MAX_PHOTOS = 6

interface PlacePopupProps {
  place: Place
  onClose: () => void
  onDelete: (id: string) => void
  onStatusChange: (id: string, status: 'visited' | 'bucket') => void
}

export function PlacePopup({ place, onClose, onDelete, onStatusChange }: PlacePopupProps) {
  const t = useTranslations('place')
  const locale = useLocale()
  const [photos, setPhotos] = useState<StoredPhoto[]>([])
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const cityName = locale === 'ko' ? place.city_name_ko : place.city_name_en
  const country = locale === 'ko' ? place.country_ko : place.country_en

  const totalCount = photos.length + pendingFiles.length
  const canAddMore = totalCount < MAX_PHOTOS

  async function loadPhotos() {
    const supabase = createClient()
    const { data } = await supabase
      .from('photos')
      .select('id, storage_path')
      .eq('place_id', place.id)
      .order('display_order')

    if (!data || data.length === 0) return

    const stored = await Promise.all(
      (data as { id: string; storage_path: string }[]).map(async (photo) => {
        const { data: signed } = await supabase.storage
          .from('photos')
          .createSignedUrl(photo.storage_path, 3600)
        return { id: photo.id, url: signed?.signedUrl || '' }
      })
    )
    setPhotos(stored.filter((p) => p.url))
  }

  useEffect(() => {
    if (place.status === 'visited') {
      loadPhotos()
    }
  }, [place.id, place.status])

  async function handleDeletePhoto(photoId: string) {
    await fetch(`/api/photos/${photoId}`, { method: 'DELETE' })
    setPhotos((prev) => prev.filter((p) => p.id !== photoId))
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return
    const incoming = Array.from(e.target.files)
    const remaining = MAX_PHOTOS - photos.length - pendingFiles.length
    const valid = incoming.filter((f) => validatePhoto(f).valid).slice(0, remaining)
    setPendingFiles((prev) => [...prev, ...valid])
    // Reset input so same file can be picked again if removed
    e.target.value = ''
  }

  function removePending(index: number) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSavePhotos() {
    setIsSaving(true)
    const formData = new FormData()
    formData.append('placeId', place.id)
    pendingFiles.forEach((f) => formData.append('photos', f))
    await fetch('/api/photos/upload', { method: 'POST', body: formData })
    setPendingFiles([])
    await loadPhotos()
    setIsSaving(false)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm mx-4 bg-[var(--panel-bg)] rounded-2xl shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg">
              {place.status === 'visited' ? '\u{1F451}' : '\u{2B50}'} {cityName}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">{country}</p>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Photo management (visited only) */}
        {place.status === 'visited' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t('photos')}
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                {totalCount} / {MAX_PHOTOS}
              </span>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {/* Existing photos */}
              {photos.map((photo) => (
                <div key={photo.id} className="relative flex-shrink-0 group">
                  <img
                    src={photo.url}
                    alt=""
                    className="w-20 h-20 rounded-lg object-cover"
                  />
                  <button
                    onClick={() => handleDeletePhoto(photo.id)}
                    className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    ✕
                  </button>
                </div>
              ))}

              {/* Pending previews */}
              {pendingFiles.map((file, i) => (
                <div key={`pending-${i}`} className="relative flex-shrink-0 group">
                  <img
                    src={URL.createObjectURL(file)}
                    alt=""
                    className="w-20 h-20 rounded-lg object-cover opacity-60"
                  />
                  <button
                    onClick={() => removePending(i)}
                    className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center"
                  >
                    ✕
                  </button>
                </div>
              ))}

              {/* Add button */}
              {canAddMore && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-20 h-20 rounded-lg border-2 border-dashed border-[var(--border)] flex items-center justify-center flex-shrink-0 hover:border-[var(--accent)] transition-colors"
                >
                  <span className="text-2xl text-[var(--text-secondary)]">+</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />

            {/* Save button */}
            {pendingFiles.length > 0 && (
              <button
                onClick={handleSavePhotos}
                disabled={isSaving}
                className="w-full py-2 text-sm rounded-lg bg-[var(--accent)] text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {isSaving ? t('saving') : t('savePhotos')}
              </button>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={() => {
              const newStatus = place.status === 'bucket' ? 'visited' : 'bucket'
              onStatusChange(place.id, newStatus)
              onClose()
            }}
            className="flex-1 py-2 text-sm rounded-lg bg-[var(--accent)] text-white hover:opacity-90 transition-opacity"
          >
            {place.status === 'bucket' ? t('markVisited') : t('markBucket')}
          </button>
          <button
            onClick={() => onDelete(place.id)}
            className="flex-1 py-2 text-sm rounded-lg border border-red-300 text-red-500 hover:bg-red-50 transition-colors"
          >
            {t('deletePlace')}
          </button>
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Type-check**

```bash
npx tsc --noEmit
```
Expected: no errors

**Step 3: Run all tests**

```bash
npx vitest run
```
Expected: all pass

**Step 4: Manual test**

1. Start dev server: `npm run dev`
2. Open a visited place → confirm photo count `X / 6` appears
3. Click "+" → pick a photo → see pending preview with ✕
4. Click Save → spinner shows → photo appears as a real thumbnail
5. Hover a real photo → ✕ appears → click it → photo removed
6. Add photos until count reaches 6 → "+" tile disappears

**Step 5: Commit**

```bash
git add src/components/place/PlacePopup.tsx
git commit -m "feat: add photo upload and delete UI to PlacePopup"
```

---

### Task 5: Final verification and build

**Step 1: Run full test suite**

```bash
npx vitest run
```
Expected: all tests pass

**Step 2: Production build**

```bash
npm run build
```
Expected: builds successfully with no errors

**Step 3: Commit if anything was missed**

```bash
git status
# If clean, nothing to do. If dirty, commit the remaining changes.
```
