# Photo Upload Feature Design

**Date:** 2026-03-07
**Feature:** Photo upload & deletion for visited places (max 6 photos)

---

## Overview

Allow users to add and delete photos on existing visited places directly from the `PlacePopup`. The photo limit is bumped from 5 to 6.

---

## UI & UX

The `PlacePopup` gains a photo management section, visible only when `place.status === 'visited'`.

**Layout (top to bottom inside the popup):**

1. **Photo count indicator** — `2 / 6` displayed subtly above the photo row.
2. **Existing photos row** — horizontal scroll of thumbnails. Each thumbnail has an ✕ button (top-right corner) that deletes that photo immediately (fires DELETE API, removes from UI).
3. **Add photos area** — shown only when `currentCount < 6`. A compact drag-drop zone or "+" tile lets the user pick up to `6 − currentCount` new files. Picked files show as local previews appended to the row.
4. **Save button** — appears only when there are pending new files. Disabled during upload, shows spinner. On success, local previews are replaced with signed URLs fetched from DB.

Bucket list places show no photo section at all.

---

## Backend Changes

### 1. DB migration — bump photo limit trigger

File: `supabase/migrations/002_photo_limit_6.sql`

```sql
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

### 2. Upload API update

File: `src/app/api/photos/upload/route.ts`

- Change `MAX_PHOTOS_PER_PLACE` from `5` to `6`
- Update error message from "Maximum 5 photos" to "Maximum 6 photos"

### 3. New DELETE API route

File: `src/app/api/photos/[photoId]/route.ts`

- `DELETE /api/photos/[photoId]`
- Auth check: 401 if not logged in
- Fetch photo row, join to `places.user_id` — 404 if not found or not owned by user
- Delete from Supabase Storage using `storage_path`
- Delete DB row
- Return `200 { success: true }`

---

## Component Changes

| File | Change |
|------|--------|
| `src/components/place/PlacePopup.tsx` | Add photo management section with existing photos, ✕ delete, pending file previews, Save button |
| `src/components/place/PhotoUploader.tsx` | Bump hardcoded max from `5` → `6` |
| `src/app/api/photos/upload/route.ts` | Bump `MAX_PHOTOS_PER_PLACE` to `6` |
| `src/app/api/photos/[photoId]/route.ts` | New DELETE handler |
| `supabase/migrations/002_photo_limit_6.sql` | Update trigger function |

---

## State Management

`PlacePopup` manages local state:
- `photos: string[]` — signed URLs of existing photos (loaded on mount)
- `pendingFiles: File[]` — new files picked but not yet uploaded

On ✕ tap → call DELETE API → remove from `photos` state.
On Save → call upload API → clear `pendingFiles` → reload `photos` from DB.

---

## Testing

- Unit test: DELETE route — unauthorized → 401, wrong user → 404, success → 200
- Update upload route test: reflect new limit of 6
- Manual: upload 6 photos → 7th rejected; delete one → can upload again
