# Let's Go — Travel Bucket List

A personal travel list web app where you can pin visited cities and bucket-list destinations on an interactive map, upload photos, and write diary notes.

![Tech Stack](https://img.shields.io/badge/Next.js_15-black?logo=next.js) ![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white) ![Mapbox](https://img.shields.io/badge/Mapbox-000?logo=mapbox) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)

## Features

- Interactive Mapbox map with emoji markers (👑 visited · ⭐ bucket list)
- Add cities by searching — results always in English
- Upload up to 6 photos per visited place
- Write a personal note/diary entry per place
- Country summary table (visited vs. bucket list count)
- Google OAuth login
- English / Korean language toggle

---

## Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project
- A [Mapbox](https://mapbox.com) account (free tier works)

---

## Local Setup

### 1. Clone the repo

```bash
git clone https://github.com/Hoonieboogie/Travel-Bucket-List.git
cd Travel-Bucket-List
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example file and fill in your own keys:

```bash
cp .env.local.example .env.local
```

Open `.env.local` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=        # Settings > API > Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=   # Settings > API > anon public key
SUPABASE_SERVICE_ROLE_KEY=       # Settings > API > service_role key (keep secret)
NEXT_PUBLIC_MAPBOX_TOKEN=        # Mapbox account > Access tokens
```

### 4. Set up the Supabase database

Run the migration files **in order** in your Supabase project's **SQL Editor**:

1. `supabase/migrations/001_initial_schema.sql` — creates tables, RLS policies, and storage bucket
2. `supabase/migrations/002_photo_limit_6.sql` — updates photo limit trigger to 6
3. `supabase/migrations/003_add_note_to_places.sql` — adds the note/diary column

### 5. Configure Supabase Auth

In your Supabase dashboard go to **Authentication > Providers** and enable **Google**. Add your Google OAuth Client ID and Secret (create credentials at [console.cloud.google.com](https://console.cloud.google.com)).

Then under **Authentication > URL Configuration** add the following to **Redirect URLs**:

```
http://localhost:3000/auth/callback
```

### 6. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```
src/
├── app/
│   ├── [locale]/          # Locale-aware routes (en / ko)
│   │   ├── page.tsx       # Main map page
│   │   └── login/
│   ├── api/
│   │   └── photos/        # Upload and delete photo routes
│   └── globals.css
├── components/
│   ├── auth/              # LoginButton, DriftingCities background
│   ├── map/               # MapView (Mapbox GL JS)
│   ├── place/             # AddPlaceModal, PlacePopup, PhotoUploader
│   ├── sidebar/           # Sidebar, PlaceCard
│   └── layout/            # TopBar, LanguageToggle
├── lib/
│   ├── supabase/          # Client and server Supabase helpers
│   ├── database.types.ts  # Generated DB types
│   └── geocoding.ts       # Mapbox geocoding helpers
├── messages/
│   ├── en.json
│   └── ko.json
└── store/
    └── placesStore.ts     # Zustand global state
```

---

## Environment Variables Reference

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Dashboard → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard → Settings → API (**never expose publicly**) |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Mapbox Account → Access Tokens |
