# Let's Go - Travel List Website Design

## Overview

A multi-user web app where users mark cities on a 2D world map as "visited" (crown) or "want to visit" (star). Users upload travel photos for visited places; bucket list places show default city images. Supports Korean/English bilingual search and UI, light/dark themes, responsive design.

Website name: **Let's Go** (terminal/monospace font style)

## Tech Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | Next.js 15 (App Router, React 19, TypeScript) | Latest stable |
| Backend/DB | Supabase (Postgres) | Free tier, RLS |
| Auth | Supabase Auth (Google, GitHub, Kakao OAuth) | |
| Storage | Supabase Storage | Private bucket, signed URLs |
| Map | Mapbox GL JS | Monochrome style, built-in clustering |
| Geocoding | Mapbox Geocoding API | Korean + English |
| Deployment | Vercel | Free tier |
| Testing | Vitest, React Testing Library, Playwright | |

## Data Model

### profiles
- `id` UUID (FK to auth.users, PK)
- `display_name` text
- `preferred_language` enum: 'ko' | 'en'
- `preferred_theme` enum: 'light' | 'dark'
- `created_at` timestamptz

### places
- `id` UUID (PK)
- `user_id` UUID (FK to profiles)
- `city_name_en` text
- `city_name_ko` text
- `country_en` text
- `country_ko` text
- `latitude` float8
- `longitude` float8
- `status` enum: 'visited' | 'bucket'
- `created_at` timestamptz

### photos
- `id` UUID (PK)
- `place_id` UUID (FK to places)
- `storage_path` text
- `display_order` int
- `uploaded_at` timestamptz

**Constraints:**
- Max 5 photos per place (app + DB level)
- Storage path pattern: `photos/{user_id}/{place_id}/`
- RLS on all tables: queries scoped to `auth.uid()`

## UI/UX Design

### Layout
- Full-screen map as main view
- **Top bar:** "Let's Go" logo (JetBrains Mono or Fira Code font), language toggle (한/EN), theme toggle, user avatar/logout
- **FAB** (bottom-right): "+ Add Place"
- **Side panel** (slides from left): list view of all places, filterable by visited/bucket

### Map
- Mapbox monochrome style: light gray (light mode), dark navy (dark mode)
- Country/city contour lines only (minimal, no terrain/label clutter)
- Star markers for bucket list places
- Crown markers for visited places
- Click marker: popup card with city name, photos, status
- Built-in Mapbox clustering with count badge on zoom out

### Add Place Modal
- Search bar with autocomplete (Mapbox Geocoding, respects language mode)
- Status toggle: "Visited" / "Want to visit"
- Visited: photo upload area (drag & drop, up to 5 photos, max 5MB each)
- Bucket: default city image preview (Mapbox Static Images API)
- Confirm button adds marker with animation

### Themes
- **Light:** white/cream background, soft gray map, warm accents
- **Dark:** deep navy/charcoal background, dark map, glowing accents
- Smooth CSS transition between themes

### Responsive
- **Desktop:** side panel + full map
- **Tablet:** collapsible side panel
- **Mobile:** bottom sheet for place list, full-screen map

## Security

### Authentication
- Supabase Auth with OAuth (Google, GitHub, Kakao)
- JWT tokens via Supabase client SDK
- Server-side session validation via Next.js middleware

### Data Access
- RLS on all tables: every query scoped to `auth.uid()`
- Users cannot access other users' data

### Photo Uploads
- File type validation: JPEG, PNG, WebP only (client + server)
- File size limit: 5MB per photo
- Upload routed through Next.js API route for sanitization/validation
- Private Supabase Storage bucket with signed URLs
- Per-user namespaced paths

### General
- Environment variables for all API keys
- CSRF protection (Next.js defaults)
- Rate limiting on API routes (upload, place creation)

## Testing

- **Unit tests (Vitest):** utility functions, data validation, photo upload logic
- **Component tests (React Testing Library):** modal, search bar, marker popups
- **E2E tests (Playwright):** individual flows (login, add place, upload photo, verify marker)
- **E2E user scenario tests (Playwright):** full journeys (sign up -> add bucket place -> verify star -> mark visited -> upload photos -> verify crown -> switch language -> verify labels -> switch theme -> verify map style)
- **RLS tests:** SQL-level verification that users cannot access each other's data

## Constraints

- Max 1000 users (within free tiers of all services)
- Mapbox free tier: 50k map loads/month
- Supabase free tier: 500MB DB, 1GB storage, 50k auth users
- Vercel free tier: 100GB bandwidth/month
