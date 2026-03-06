# Let's Go - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a multi-user travel map website where users mark cities as visited (crown) or bucket list (star) on an interactive 2D world map with photo uploads, bilingual support (Korean/English), and light/dark themes.

**Architecture:** Next.js 15 App Router frontend deployed on Vercel, with Supabase handling auth (Google/GitHub/Kakao OAuth), Postgres database with RLS, and file storage. Mapbox GL JS renders the interactive map with monochrome contour-line styling and built-in clustering.

**Tech Stack:** Next.js 15, React 19, TypeScript, Supabase (Auth + Postgres + Storage), Mapbox GL JS, Tailwind CSS 4, next-intl (i18n), Vitest, React Testing Library, Playwright

---

## Task 1: Project Scaffolding & Configuration

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.js`
- Create: `.env.local.example`
- Create: `.gitignore`
- Create: `src/app/layout.tsx`, `src/app/page.tsx`

**Step 1: Initialize Next.js project**

Run:
```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

Expected: Project scaffolded with App Router, TypeScript, Tailwind CSS, ESLint.

**Step 2: Install core dependencies**

Run:
```bash
npm install @supabase/supabase-js @supabase/ssr mapbox-gl @mapbox/mapbox-gl-geocoder next-intl next-themes zustand
npm install -D @types/mapbox-gl vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test
```

**Step 3: Create `.env.local.example`**

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
NEXT_PUBLIC_MAPBOX_TOKEN=your_mapbox_token
```

**Step 4: Create Vitest config**

Create `vitest.config.ts`:
```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
```

Create `src/test/setup.ts`:
```typescript
import '@testing-library/jest-dom/vitest'
```

**Step 5: Create Playwright config**

Create `playwright.config.ts`:
```typescript
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
  use: {
    baseURL: 'http://localhost:3000',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 14'] } },
  ],
})
```

**Step 6: Add scripts to `package.json`**

Add to scripts:
```json
{
  "test": "vitest",
  "test:ui": "vitest --ui",
  "test:e2e": "playwright test",
  "test:e2e:ui": "playwright test --ui"
}
```

**Step 7: Update `.gitignore`**

Append:
```
.env.local
.env*.local
```

**Step 8: Commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js project with testing and dependencies"
```

---

## Task 2: Supabase Database Schema & RLS

**Files:**
- Create: `supabase/migrations/001_initial_schema.sql`
- Create: `src/lib/supabase/client.ts`
- Create: `src/lib/supabase/server.ts`
- Create: `src/lib/supabase/middleware.ts`
- Create: `src/lib/database.types.ts`

**Step 1: Create migration file**

Create `supabase/migrations/001_initial_schema.sql`:
```sql
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text,
  preferred_language text not null default 'en' check (preferred_language in ('ko', 'en')),
  preferred_theme text not null default 'light' check (preferred_theme in ('light', 'dark')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', 'User'));
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Places table
create table public.places (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles on delete cascade not null,
  city_name_en text not null,
  city_name_ko text not null,
  country_en text not null,
  country_ko text not null,
  latitude float8 not null,
  longitude float8 not null,
  status text not null check (status in ('visited', 'bucket')),
  created_at timestamptz not null default now()
);

alter table public.places enable row level security;

create policy "Users can view own places"
  on public.places for select using (auth.uid() = user_id);
create policy "Users can insert own places"
  on public.places for insert with check (auth.uid() = user_id);
create policy "Users can update own places"
  on public.places for update using (auth.uid() = user_id);
create policy "Users can delete own places"
  on public.places for delete using (auth.uid() = user_id);

-- Photos table
create table public.photos (
  id uuid primary key default uuid_generate_v4(),
  place_id uuid references public.places on delete cascade not null,
  storage_path text not null,
  display_order int not null default 0,
  uploaded_at timestamptz not null default now()
);

alter table public.photos enable row level security;

create policy "Users can view own photos"
  on public.photos for select
  using (exists (
    select 1 from public.places where places.id = photos.place_id and places.user_id = auth.uid()
  ));
create policy "Users can insert own photos"
  on public.photos for insert
  with check (exists (
    select 1 from public.places where places.id = photos.place_id and places.user_id = auth.uid()
  ));
create policy "Users can delete own photos"
  on public.photos for delete
  using (exists (
    select 1 from public.places where places.id = photos.place_id and places.user_id = auth.uid()
  ));

-- Max 5 photos per place constraint
create or replace function public.check_photo_limit()
returns trigger as $$
begin
  if (select count(*) from public.photos where place_id = new.place_id) >= 5 then
    raise exception 'Maximum 5 photos per place';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger enforce_photo_limit
  before insert on public.photos
  for each row execute function public.check_photo_limit();

-- Create storage bucket
insert into storage.buckets (id, name, public) values ('photos', 'photos', false);

-- Storage RLS
create policy "Users can upload own photos"
  on storage.objects for insert
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can view own photos"
  on storage.objects for select
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can delete own photos"
  on storage.objects for delete
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
```

**Step 2: Create Supabase client utilities**

Create `src/lib/supabase/client.ts`:
```typescript
import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/database.types'

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

Create `src/lib/supabase/server.ts`:
```typescript
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/lib/database.types'

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server component - ignore
          }
        },
      },
    }
  )
}
```

Create `src/lib/supabase/middleware.ts`:
```typescript
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // Redirect unauthenticated users to login (except for login page and auth callback)
  if (
    !user &&
    !request.nextUrl.pathname.startsWith('/login') &&
    !request.nextUrl.pathname.startsWith('/auth')
  ) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
```

**Step 3: Create middleware**

Create `src/middleware.ts`:
```typescript
import { updateSession } from '@/lib/supabase/middleware'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
```

**Step 4: Create TypeScript types for database**

Create `src/lib/database.types.ts`:
```typescript
export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          preferred_language: 'ko' | 'en'
          preferred_theme: 'light' | 'dark'
          created_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          preferred_language?: 'ko' | 'en'
          preferred_theme?: 'light' | 'dark'
          created_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          preferred_language?: 'ko' | 'en'
          preferred_theme?: 'light' | 'dark'
        }
      }
      places: {
        Row: {
          id: string
          user_id: string
          city_name_en: string
          city_name_ko: string
          country_en: string
          country_ko: string
          latitude: number
          longitude: number
          status: 'visited' | 'bucket'
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          city_name_en: string
          city_name_ko: string
          country_en: string
          country_ko: string
          latitude: number
          longitude: number
          status: 'visited' | 'bucket'
          created_at?: string
        }
        Update: {
          city_name_en?: string
          city_name_ko?: string
          country_en?: string
          country_ko?: string
          latitude?: number
          longitude?: number
          status?: 'visited' | 'bucket'
        }
      }
      photos: {
        Row: {
          id: string
          place_id: string
          storage_path: string
          display_order: number
          uploaded_at: string
        }
        Insert: {
          id?: string
          place_id: string
          storage_path: string
          display_order?: number
          uploaded_at?: string
        }
        Update: {
          storage_path?: string
          display_order?: number
        }
      }
    }
  }
}
```

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: add Supabase schema, RLS policies, and client utilities"
```

---

## Task 3: Internationalization (i18n) Setup

**Files:**
- Create: `src/i18n/request.ts`
- Create: `src/i18n/routing.ts`
- Create: `src/messages/en.json`
- Create: `src/messages/ko.json`
- Modify: `next.config.ts`
- Modify: `src/app/layout.tsx`

**Step 1: Create message files**

Create `src/messages/en.json`:
```json
{
  "common": {
    "appName": "Let's Go",
    "loading": "Loading...",
    "save": "Save",
    "cancel": "Cancel",
    "delete": "Delete",
    "confirm": "Confirm"
  },
  "auth": {
    "login": "Log In",
    "logout": "Log Out",
    "loginWith": "Log in with {provider}"
  },
  "map": {
    "addPlace": "Add Place",
    "visited": "Visited",
    "bucketList": "Want to Visit",
    "searchPlaceholder": "Search for a city...",
    "noPlaces": "No places added yet"
  },
  "place": {
    "uploadPhotos": "Upload Photos",
    "maxPhotos": "Up to 5 photos (max 5MB each)",
    "dragDrop": "Drag & drop or click to upload",
    "defaultImage": "Default city image",
    "deletePlace": "Delete Place",
    "editPlace": "Edit Place",
    "photos": "Photos"
  },
  "settings": {
    "language": "Language",
    "theme": "Theme",
    "light": "Light",
    "dark": "Dark"
  },
  "sidebar": {
    "allPlaces": "All Places",
    "filter": "Filter",
    "all": "All",
    "visitedOnly": "Visited",
    "bucketOnly": "Bucket List"
  }
}
```

Create `src/messages/ko.json`:
```json
{
  "common": {
    "appName": "Let's Go",
    "loading": "로딩 중...",
    "save": "저장",
    "cancel": "취소",
    "delete": "삭제",
    "confirm": "확인"
  },
  "auth": {
    "login": "로그인",
    "logout": "로그아웃",
    "loginWith": "{provider}로 로그인"
  },
  "map": {
    "addPlace": "장소 추가",
    "visited": "방문 완료",
    "bucketList": "가고 싶은 곳",
    "searchPlaceholder": "도시를 검색하세요...",
    "noPlaces": "아직 추가된 장소가 없습니다"
  },
  "place": {
    "uploadPhotos": "사진 업로드",
    "maxPhotos": "최대 5장 (각 5MB 이하)",
    "dragDrop": "드래그 앤 드롭 또는 클릭하여 업로드",
    "defaultImage": "기본 도시 이미지",
    "deletePlace": "장소 삭제",
    "editPlace": "장소 수정",
    "photos": "사진"
  },
  "settings": {
    "language": "언어",
    "theme": "테마",
    "light": "라이트",
    "dark": "다크"
  },
  "sidebar": {
    "allPlaces": "모든 장소",
    "filter": "필터",
    "all": "전체",
    "visitedOnly": "방문한 곳",
    "bucketOnly": "버킷 리스트"
  }
}
```

**Step 2: Configure next-intl**

Create `src/i18n/routing.ts`:
```typescript
import { defineRouting } from 'next-intl/routing'

export const routing = defineRouting({
  locales: ['en', 'ko'],
  defaultLocale: 'en',
})
```

Create `src/i18n/request.ts`:
```typescript
import { getRequestConfig } from 'next-intl/server'
import { routing } from './routing'

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale
  if (!locale || !routing.locales.includes(locale as any)) {
    locale = routing.defaultLocale
  }

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  }
})
```

**Step 3: Update `next.config.ts`**

```typescript
import createNextIntlPlugin from 'next-intl/plugin'
import type { NextConfig } from 'next'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const nextConfig: NextConfig = {}

export default withNextIntl(nextConfig)
```

**Step 4: Restructure app directory for locale routing**

Move to locale-based routing:
- Create: `src/app/[locale]/layout.tsx`
- Create: `src/app/[locale]/page.tsx`
- Create: `src/app/[locale]/login/page.tsx`
- Create: `src/app/[locale]/auth/callback/route.ts`

`src/app/[locale]/layout.tsx`:
```typescript
import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { ThemeProvider } from 'next-themes'
import '@/app/globals.css'

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!routing.locales.includes(locale as any)) {
    notFound()
  }

  const messages = await getMessages()

  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <NextIntlClientProvider messages={messages}>
            {children}
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
```

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: add i18n setup with Korean and English translations"
```

---

## Task 4: Authentication (Login Page + OAuth)

**Files:**
- Create: `src/app/[locale]/login/page.tsx`
- Create: `src/app/[locale]/auth/callback/route.ts`
- Create: `src/components/auth/LoginButton.tsx`
- Test: `src/components/auth/__tests__/LoginButton.test.tsx`

**Step 1: Write failing test for LoginButton**

Create `src/components/auth/__tests__/LoginButton.test.tsx`:
```typescript
import { render, screen } from '@testing-library/react'
import { LoginButton } from '../LoginButton'
import { describe, it, expect } from 'vitest'

describe('LoginButton', () => {
  it('renders provider name', () => {
    render(<LoginButton provider="google" label="Log in with Google" />)
    expect(screen.getByText('Log in with Google')).toBeInTheDocument()
  })

  it('renders correct icon for each provider', () => {
    const { rerender } = render(<LoginButton provider="google" label="Google" />)
    expect(screen.getByTestId('icon-google')).toBeInTheDocument()

    rerender(<LoginButton provider="github" label="GitHub" />)
    expect(screen.getByTestId('icon-github')).toBeInTheDocument()

    rerender(<LoginButton provider="kakao" label="Kakao" />)
    expect(screen.getByTestId('icon-kakao')).toBeInTheDocument()
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/auth/__tests__/LoginButton.test.tsx`
Expected: FAIL

**Step 3: Implement LoginButton**

Create `src/components/auth/LoginButton.tsx`:
```typescript
'use client'

import { createClient } from '@/lib/supabase/client'

type Provider = 'google' | 'github' | 'kakao'

const icons: Record<Provider, { testId: string; label: string }> = {
  google: { testId: 'icon-google', label: 'G' },
  github: { testId: 'icon-github', label: 'GH' },
  kakao: { testId: 'icon-kakao', label: 'K' },
}

export function LoginButton({ provider, label }: { provider: Provider; label: string }) {
  const handleLogin = async () => {
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
  }

  return (
    <button
      onClick={handleLogin}
      className="flex items-center justify-center gap-3 w-full px-6 py-3 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors text-sm font-medium"
    >
      <span data-testid={icons[provider].testId} className="text-lg">
        {icons[provider].label}
      </span>
      {label}
    </button>
  )
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/auth/__tests__/LoginButton.test.tsx`
Expected: PASS

**Step 5: Create login page**

Create `src/app/[locale]/login/page.tsx`:
```typescript
import { useTranslations } from 'next-intl'
import { LoginButton } from '@/components/auth/LoginButton'

export default function LoginPage() {
  const t = useTranslations('auth')

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950">
      <div className="w-full max-w-sm p-8 space-y-6">
        <h1 className="text-4xl font-bold text-center font-mono tracking-tight">
          Let&apos;s Go
        </h1>
        <p className="text-center text-neutral-500 dark:text-neutral-400 text-sm">
          {t('login')}
        </p>
        <div className="space-y-3">
          <LoginButton provider="google" label={t('loginWith', { provider: 'Google' })} />
          <LoginButton provider="github" label={t('loginWith', { provider: 'GitHub' })} />
          <LoginButton provider="kakao" label={t('loginWith', { provider: 'Kakao' })} />
        </div>
      </div>
    </div>
  )
}
```

**Step 6: Create auth callback route**

Create `src/app/[locale]/auth/callback/route.ts`:
```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const locale = request.url.split('/')[3] || 'en'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${origin}/${locale}`)
    }
  }

  return NextResponse.redirect(`${origin}/${locale}/login?error=auth`)
}
```

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: add login page with Google, GitHub, and Kakao OAuth"
```

---

## Task 5: Theme System (Light/Dark Mode)

**Files:**
- Create: `src/components/theme/ThemeToggle.tsx`
- Create: `src/hooks/useUserPreferences.ts`
- Modify: `src/app/globals.css` (add theme variables)
- Test: `src/components/theme/__tests__/ThemeToggle.test.tsx`

**Step 1: Write failing test**

Create `src/components/theme/__tests__/ThemeToggle.test.tsx`:
```typescript
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeToggle } from '../ThemeToggle'
import { describe, it, expect, vi } from 'vitest'

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}))

describe('ThemeToggle', () => {
  it('renders toggle button', () => {
    render(<ThemeToggle />)
    expect(screen.getByRole('button', { name: /theme/i })).toBeInTheDocument()
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/theme/__tests__/ThemeToggle.test.tsx`
Expected: FAIL

**Step 3: Implement ThemeToggle**

Create `src/components/theme/ThemeToggle.tsx`:
```typescript
'use client'

import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])
  if (!mounted) return null

  return (
    <button
      aria-label="Toggle theme"
      onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
      className="p-2 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
    >
      {theme === 'light' ? (
        <span className="text-lg">&#x1F319;</span>
      ) : (
        <span className="text-lg">&#x2600;&#xFE0F;</span>
      )}
    </button>
  )
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/theme/__tests__/ThemeToggle.test.tsx`
Expected: PASS

**Step 5: Add theme CSS variables to `globals.css`**

Append theme-aware map styles to `src/app/globals.css`:
```css
:root {
  --map-bg: #f5f5f5;
  --panel-bg: #ffffff;
  --text-primary: #1a1a1a;
  --text-secondary: #666666;
  --accent: #e67e22;
  --border: #e5e5e5;
}

.dark {
  --map-bg: #0a0a1a;
  --panel-bg: #1a1a2e;
  --text-primary: #f0f0f0;
  --text-secondary: #a0a0a0;
  --accent: #f39c12;
  --border: #2a2a3e;
}

body {
  transition: background-color 0.3s ease, color 0.3s ease;
}
```

**Step 6: Create user preferences hook**

Create `src/hooks/useUserPreferences.ts`:
```typescript
'use client'

import { createClient } from '@/lib/supabase/client'
import { useTheme } from 'next-themes'
import { useRouter, usePathname } from 'next/navigation'
import { useCallback } from 'react'

export function useUserPreferences() {
  const { setTheme } = useTheme()
  const router = useRouter()
  const pathname = usePathname()

  const updateTheme = useCallback(async (theme: 'light' | 'dark') => {
    setTheme(theme)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase.from('profiles').update({ preferred_theme: theme }).eq('id', user.id)
    }
  }, [setTheme])

  const updateLanguage = useCallback(async (language: 'ko' | 'en') => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase.from('profiles').update({ preferred_language: language }).eq('id', user.id)
    }
    // Switch locale in URL
    const segments = pathname.split('/')
    segments[1] = language
    router.push(segments.join('/'))
  }, [router, pathname])

  return { updateTheme, updateLanguage }
}
```

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: add light/dark theme system with user preference persistence"
```

---

## Task 6: Map Component (Mapbox GL JS)

**Files:**
- Create: `src/components/map/MapView.tsx`
- Create: `src/components/map/mapStyles.ts`
- Create: `src/components/map/markers.ts`
- Test: `src/components/map/__tests__/mapStyles.test.ts`

**Step 1: Write failing test for map styles**

Create `src/components/map/__tests__/mapStyles.test.ts`:
```typescript
import { getMapStyle } from '../mapStyles'
import { describe, it, expect } from 'vitest'

describe('getMapStyle', () => {
  it('returns light style URL for light theme', () => {
    expect(getMapStyle('light')).toBe('mapbox://styles/mapbox/light-v11')
  })

  it('returns dark style URL for dark theme', () => {
    expect(getMapStyle('dark')).toBe('mapbox://styles/mapbox/dark-v11')
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/map/__tests__/mapStyles.test.ts`
Expected: FAIL

**Step 3: Implement map styles**

Create `src/components/map/mapStyles.ts`:
```typescript
export function getMapStyle(theme: 'light' | 'dark'): string {
  return theme === 'light'
    ? 'mapbox://styles/mapbox/light-v11'
    : 'mapbox://styles/mapbox/dark-v11'
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/map/__tests__/mapStyles.test.ts`
Expected: PASS

**Step 5: Create marker utilities**

Create `src/components/map/markers.ts`:
```typescript
export function createMarkerElement(status: 'visited' | 'bucket'): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'custom-marker'
  el.style.fontSize = '28px'
  el.style.cursor = 'pointer'
  el.style.filter = 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))'
  el.textContent = status === 'visited' ? '\u{1F451}' : '\u{2B50}'
  return el
}
```

**Step 6: Create MapView component**

Create `src/components/map/MapView.tsx`:
```typescript
'use client'

import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { useTheme } from 'next-themes'
import { getMapStyle } from './mapStyles'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!

interface MapViewProps {
  places: Place[]
  onMarkerClick: (place: Place) => void
}

export function MapView({ places, onMarkerClick }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<mapboxgl.Map | null>(null)
  const { theme } = useTheme()

  useEffect(() => {
    if (!mapContainer.current || map.current) return

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: getMapStyle((theme as 'light' | 'dark') || 'light'),
      center: [0, 20],
      zoom: 2,
    })

    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right')

    return () => {
      map.current?.remove()
      map.current = null
    }
  }, [])

  // Update style on theme change
  useEffect(() => {
    if (map.current && theme) {
      map.current.setStyle(getMapStyle(theme as 'light' | 'dark'))
    }
  }, [theme])

  // Update markers/clusters when places change
  useEffect(() => {
    if (!map.current) return

    const onStyleLoad = () => {
      const m = map.current!

      // Remove existing source if present
      if (m.getSource('places')) {
        m.removeLayer('clusters')
        m.removeLayer('cluster-count')
        m.removeLayer('unclustered-visited')
        m.removeLayer('unclustered-bucket')
        m.removeSource('places')
      }

      const geojson: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: places.map((place) => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [place.longitude, place.latitude],
          },
          properties: {
            id: place.id,
            status: place.status,
            city_name_en: place.city_name_en,
            city_name_ko: place.city_name_ko,
          },
        })),
      }

      m.addSource('places', {
        type: 'geojson',
        data: geojson,
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 50,
      })

      // Cluster circles
      m.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'places',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': theme === 'dark' ? '#f39c12' : '#e67e22',
          'circle-radius': ['step', ['get', 'point_count'], 20, 10, 30, 30, 40],
          'circle-opacity': 0.8,
        },
      })

      // Cluster count labels
      m.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'places',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': '{point_count_abbreviated}',
          'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
          'text-size': 14,
        },
        paint: {
          'text-color': '#ffffff',
        },
      })

      // Visited markers (crown symbol)
      m.addLayer({
        id: 'unclustered-visited',
        type: 'symbol',
        source: 'places',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'status'], 'visited']],
        layout: {
          'text-field': '\u{1F451}',
          'text-size': 28,
          'text-allow-overlap': true,
        },
      })

      // Bucket markers (star symbol)
      m.addLayer({
        id: 'unclustered-bucket',
        type: 'symbol',
        source: 'places',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'status'], 'bucket']],
        layout: {
          'text-field': '\u{2B50}',
          'text-size': 28,
          'text-allow-overlap': true,
        },
      })

      // Click handlers
      m.on('click', 'clusters', (e) => {
        const features = m.queryRenderedFeatures(e.point, { layers: ['clusters'] })
        const clusterId = features[0]?.properties?.cluster_id
        const source = m.getSource('places') as mapboxgl.GeoJSONSource
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err || !zoom) return
          m.easeTo({
            center: (features[0].geometry as GeoJSON.Point).coordinates as [number, number],
            zoom,
          })
        })
      })

      const handleMarkerClick = (layerId: string) => {
        m.on('click', layerId, (e) => {
          const feature = e.features?.[0]
          if (feature) {
            const place = places.find((p) => p.id === feature.properties?.id)
            if (place) onMarkerClick(place)
          }
        })
        m.on('mouseenter', layerId, () => { m.getCanvas().style.cursor = 'pointer' })
        m.on('mouseleave', layerId, () => { m.getCanvas().style.cursor = '' })
      }

      handleMarkerClick('unclustered-visited')
      handleMarkerClick('unclustered-bucket')
    }

    if (map.current.isStyleLoaded()) {
      onStyleLoad()
    } else {
      map.current.on('style.load', onStyleLoad)
    }
  }, [places, theme, onMarkerClick])

  return <div ref={mapContainer} className="w-full h-full" />
}
```

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: add Mapbox map component with clustering and themed styles"
```

---

## Task 7: City Search (Mapbox Geocoding)

**Files:**
- Create: `src/components/search/CitySearch.tsx`
- Create: `src/lib/geocoding.ts`
- Test: `src/lib/__tests__/geocoding.test.ts`

**Step 1: Write failing test for geocoding utility**

Create `src/lib/__tests__/geocoding.test.ts`:
```typescript
import { buildGeocodingUrl, parseGeocodingResult } from '../geocoding'
import { describe, it, expect } from 'vitest'

describe('buildGeocodingUrl', () => {
  it('builds URL with language parameter', () => {
    const url = buildGeocodingUrl('Seoul', 'ko')
    expect(url).toContain('Seoul')
    expect(url).toContain('language=ko')
    expect(url).toContain('types=place')
  })

  it('encodes query parameter', () => {
    const url = buildGeocodingUrl('New York', 'en')
    expect(url).toContain('New%20York')
  })
})

describe('parseGeocodingResult', () => {
  it('extracts city data from Mapbox response feature', () => {
    const feature = {
      place_name: 'Seoul, South Korea',
      center: [126.978, 37.5665],
      text: 'Seoul',
      context: [{ id: 'country.1', text: 'South Korea', short_code: 'kr' }],
    }
    const result = parseGeocodingResult(feature)
    expect(result).toEqual({
      cityName: 'Seoul',
      country: 'South Korea',
      latitude: 37.5665,
      longitude: 126.978,
    })
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/__tests__/geocoding.test.ts`
Expected: FAIL

**Step 3: Implement geocoding utilities**

Create `src/lib/geocoding.ts`:
```typescript
const MAPBOX_GEOCODING_BASE = 'https://api.mapbox.com/geocoding/v5/mapbox.places'

export function buildGeocodingUrl(query: string, language: string): string {
  const encoded = encodeURIComponent(query)
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  return `${MAPBOX_GEOCODING_BASE}/${encoded}.json?access_token=${token}&types=place&language=${language}&limit=5`
}

export interface GeocodingResult {
  cityName: string
  country: string
  latitude: number
  longitude: number
}

export function parseGeocodingResult(feature: any): GeocodingResult {
  const countryContext = feature.context?.find((c: any) => c.id.startsWith('country'))
  return {
    cityName: feature.text,
    country: countryContext?.text || '',
    latitude: feature.center[1],
    longitude: feature.center[0],
  }
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/__tests__/geocoding.test.ts`
Expected: PASS

**Step 5: Create CitySearch component**

Create `src/components/search/CitySearch.tsx`:
```typescript
'use client'

import { useState, useEffect, useRef } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { buildGeocodingUrl, parseGeocodingResult, type GeocodingResult } from '@/lib/geocoding'

interface CitySearchProps {
  onSelect: (result: GeocodingResult) => void
}

export function CitySearch({ onSelect }: CitySearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<(GeocodingResult & { raw: any })[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const locale = useLocale()
  const t = useTranslations('map')
  const debounceRef = useRef<NodeJS.Timeout>()

  useEffect(() => {
    if (query.length < 2) {
      setResults([])
      return
    }

    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      const url = buildGeocodingUrl(query, locale)
      const res = await fetch(url)
      const data = await res.json()
      const parsed = data.features?.map((f: any) => ({
        ...parseGeocodingResult(f),
        raw: f,
      })) || []
      setResults(parsed)
      setIsOpen(true)
    }, 300)

    return () => clearTimeout(debounceRef.current)
  }, [query, locale])

  return (
    <div className="relative w-full">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('searchPlaceholder')}
        className="w-full px-4 py-3 rounded-lg border border-[var(--border)] bg-[var(--panel-bg)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
      />
      {isOpen && results.length > 0 && (
        <ul className="absolute z-50 w-full mt-1 bg-[var(--panel-bg)] border border-[var(--border)] rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {results.map((result, i) => (
            <li key={i}>
              <button
                onClick={() => {
                  onSelect(result)
                  setQuery(result.cityName)
                  setIsOpen(false)
                }}
                className="w-full text-left px-4 py-3 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
              >
                <span className="font-medium">{result.cityName}</span>
                <span className="text-sm text-[var(--text-secondary)] ml-2">{result.country}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
```

**Step 6: Commit**

```bash
git add -A
git commit -m "feat: add city search with Mapbox Geocoding (Korean + English)"
```

---

## Task 8: Add Place Modal

**Files:**
- Create: `src/components/place/AddPlaceModal.tsx`
- Create: `src/components/place/PhotoUploader.tsx`
- Create: `src/lib/photos.ts`
- Test: `src/lib/__tests__/photos.test.ts`

**Step 1: Write failing test for photo validation**

Create `src/lib/__tests__/photos.test.ts`:
```typescript
import { validatePhoto } from '../photos'
import { describe, it, expect } from 'vitest'

describe('validatePhoto', () => {
  it('accepts valid JPEG file', () => {
    const file = new File([''], 'photo.jpg', { type: 'image/jpeg' })
    Object.defineProperty(file, 'size', { value: 1024 * 1024 }) // 1MB
    expect(validatePhoto(file)).toEqual({ valid: true })
  })

  it('rejects files over 5MB', () => {
    const file = new File([''], 'photo.jpg', { type: 'image/jpeg' })
    Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 })
    expect(validatePhoto(file)).toEqual({ valid: false, error: 'File size exceeds 5MB' })
  })

  it('rejects invalid file types', () => {
    const file = new File([''], 'doc.pdf', { type: 'application/pdf' })
    Object.defineProperty(file, 'size', { value: 1024 })
    expect(validatePhoto(file)).toEqual({ valid: false, error: 'Only JPEG, PNG, and WebP files are allowed' })
  })

  it('accepts PNG and WebP', () => {
    const png = new File([''], 'photo.png', { type: 'image/png' })
    Object.defineProperty(png, 'size', { value: 1024 })
    expect(validatePhoto(png)).toEqual({ valid: true })

    const webp = new File([''], 'photo.webp', { type: 'image/webp' })
    Object.defineProperty(webp, 'size', { value: 1024 })
    expect(validatePhoto(webp)).toEqual({ valid: true })
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/__tests__/photos.test.ts`
Expected: FAIL

**Step 3: Implement photo validation**

Create `src/lib/photos.ts`:
```typescript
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
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/__tests__/photos.test.ts`
Expected: PASS

**Step 5: Create PhotoUploader component**

Create `src/components/place/PhotoUploader.tsx`:
```typescript
'use client'

import { useCallback, useState } from 'react'
import { useTranslations } from 'next-intl'
import { validatePhoto } from '@/lib/photos'

interface PhotoUploaderProps {
  files: File[]
  onFilesChange: (files: File[]) => void
}

export function PhotoUploader({ files, onFilesChange }: PhotoUploaderProps) {
  const t = useTranslations('place')
  const [error, setError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const addFiles = useCallback((newFiles: FileList | null) => {
    if (!newFiles) return
    setError(null)

    const validFiles: File[] = []
    for (const file of Array.from(newFiles)) {
      const result = validatePhoto(file)
      if (!result.valid) {
        setError(result.error!)
        return
      }
      validFiles.push(file)
    }

    const total = files.length + validFiles.length
    if (total > 5) {
      setError(t('maxPhotos'))
      return
    }

    onFilesChange([...files, ...validFiles])
  }, [files, onFilesChange, t])

  const removeFile = (index: number) => {
    onFilesChange(files.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); addFiles(e.dataTransfer.files) }}
        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
          isDragging ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-[var(--border)]'
        }`}
        onClick={() => document.getElementById('photo-input')?.click()}
      >
        <p className="text-[var(--text-secondary)] text-sm">{t('dragDrop')}</p>
        <p className="text-[var(--text-secondary)] text-xs mt-1">{t('maxPhotos')}</p>
        <input
          id="photo-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => addFiles(e.target.files)}
          className="hidden"
        />
      </div>

      {error && <p className="text-red-500 text-sm">{error}</p>}

      {files.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {files.map((file, i) => (
            <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden">
              <img
                src={URL.createObjectURL(file)}
                alt=""
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => removeFile(i)}
                className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center"
              >
                x
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
```

**Step 6: Create AddPlaceModal**

Create `src/components/place/AddPlaceModal.tsx`:
```typescript
'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { CitySearch } from '@/components/search/CitySearch'
import { PhotoUploader } from './PhotoUploader'
import type { GeocodingResult } from '@/lib/geocoding'

interface AddPlaceModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: {
    city: GeocodingResult
    cityNameKo: string
    cityNameEn: string
    countryKo: string
    countryEn: string
    status: 'visited' | 'bucket'
    photos: File[]
  }) => void
}

export function AddPlaceModal({ isOpen, onClose, onSubmit }: AddPlaceModalProps) {
  const t = useTranslations()
  const [selectedCity, setSelectedCity] = useState<GeocodingResult | null>(null)
  const [status, setStatus] = useState<'visited' | 'bucket'>('bucket')
  const [photos, setPhotos] = useState<File[]>([])

  if (!isOpen) return null

  const handleSubmit = () => {
    if (!selectedCity) return
    onSubmit({
      city: selectedCity,
      cityNameEn: selectedCity.cityName,
      cityNameKo: selectedCity.cityName,
      countryEn: selectedCity.country,
      countryKo: selectedCity.country,
      status,
      photos,
    })
    // Reset
    setSelectedCity(null)
    setStatus('bucket')
    setPhotos([])
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md mx-4 bg-[var(--panel-bg)] rounded-2xl shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-bold font-mono">{t('map.addPlace')}</h2>

        {/* City Search */}
        <CitySearch onSelect={setSelectedCity} />

        {selectedCity && (
          <p className="text-sm text-[var(--text-secondary)]">
            {selectedCity.cityName}, {selectedCity.country}
          </p>
        )}

        {/* Status Toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => setStatus('bucket')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              status === 'bucket'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-neutral-100 dark:bg-neutral-800 text-[var(--text-primary)]'
            }`}
          >
            {t('map.bucketList')}
          </button>
          <button
            onClick={() => setStatus('visited')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              status === 'visited'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-neutral-100 dark:bg-neutral-800 text-[var(--text-primary)]'
            }`}
          >
            {t('map.visited')}
          </button>
        </div>

        {/* Photo Upload (only for visited) */}
        {status === 'visited' && (
          <PhotoUploader files={photos} onFilesChange={setPhotos} />
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-lg border border-[var(--border)] text-sm font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={!selectedCity}
            className="flex-1 py-2.5 rounded-lg bg-[var(--accent)] text-white text-sm font-medium disabled:opacity-50 hover:opacity-90 transition-opacity"
          >
            {t('common.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
```

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: add place modal with city search, photo upload, and status toggle"
```

---

## Task 9: Photo Upload API Route

**Files:**
- Create: `src/app/api/photos/upload/route.ts`

**Step 1: Create secure upload API route**

Create `src/app/api/photos/upload/route.ts`:
```typescript
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024
const MAX_PHOTOS_PER_PLACE = 5

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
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

  if ((count || 0) + files.length > MAX_PHOTOS_PER_PLACE) {
    return NextResponse.json({ error: 'Maximum 5 photos per place' }, { status: 400 })
  }

  // Validate and upload each file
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
    })

    if (dbError) {
      return NextResponse.json({ error: 'Database error' }, { status: 500 })
    }

    uploadedPhotos.push(storagePath)
  }

  return NextResponse.json({ paths: uploadedPhotos })
}
```

**Step 2: Commit**

```bash
git add -A
git commit -m "feat: add secure photo upload API route with validation"
```

---

## Task 10: State Management (Zustand Store)

**Files:**
- Create: `src/store/placesStore.ts`
- Test: `src/store/__tests__/placesStore.test.ts`

**Step 1: Write failing test**

Create `src/store/__tests__/placesStore.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { usePlacesStore } from '../placesStore'

describe('placesStore', () => {
  beforeEach(() => {
    usePlacesStore.setState({ places: [], isLoading: false })
  })

  it('sets places', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'Seoul',
      city_name_ko: '서울',
      country_en: 'South Korea',
      country_ko: '대한민국',
      latitude: 37.5665,
      longitude: 126.978,
      status: 'visited' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().setPlaces([place])
    expect(usePlacesStore.getState().places).toHaveLength(1)
    expect(usePlacesStore.getState().places[0].city_name_en).toBe('Seoul')
  })

  it('adds a place', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'Tokyo',
      city_name_ko: '도쿄',
      country_en: 'Japan',
      country_ko: '일본',
      latitude: 35.6762,
      longitude: 139.6503,
      status: 'bucket' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().addPlace(place)
    expect(usePlacesStore.getState().places).toHaveLength(1)
  })

  it('removes a place', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'Paris',
      city_name_ko: '파리',
      country_en: 'France',
      country_ko: '프랑스',
      latitude: 48.8566,
      longitude: 2.3522,
      status: 'bucket' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().addPlace(place)
    usePlacesStore.getState().removePlace('1')
    expect(usePlacesStore.getState().places).toHaveLength(0)
  })

  it('updates a place status', () => {
    const place = {
      id: '1',
      user_id: 'u1',
      city_name_en: 'London',
      city_name_ko: '런던',
      country_en: 'UK',
      country_ko: '영국',
      latitude: 51.5074,
      longitude: -0.1278,
      status: 'bucket' as const,
      created_at: '2026-01-01',
    }

    usePlacesStore.getState().addPlace(place)
    usePlacesStore.getState().updatePlace('1', { status: 'visited' })
    expect(usePlacesStore.getState().places[0].status).toBe('visited')
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/store/__tests__/placesStore.test.ts`
Expected: FAIL

**Step 3: Implement store**

Create `src/store/placesStore.ts`:
```typescript
import { create } from 'zustand'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

interface PlacesState {
  places: Place[]
  isLoading: boolean
  filter: 'all' | 'visited' | 'bucket'
  selectedPlace: Place | null
  setPlaces: (places: Place[]) => void
  addPlace: (place: Place) => void
  removePlace: (id: string) => void
  updatePlace: (id: string, updates: Partial<Place>) => void
  setFilter: (filter: 'all' | 'visited' | 'bucket') => void
  setSelectedPlace: (place: Place | null) => void
  setLoading: (loading: boolean) => void
}

export const usePlacesStore = create<PlacesState>((set) => ({
  places: [],
  isLoading: false,
  filter: 'all',
  selectedPlace: null,
  setPlaces: (places) => set({ places }),
  addPlace: (place) => set((state) => ({ places: [...state.places, place] })),
  removePlace: (id) => set((state) => ({ places: state.places.filter((p) => p.id !== id) })),
  updatePlace: (id, updates) =>
    set((state) => ({
      places: state.places.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    })),
  setFilter: (filter) => set({ filter }),
  setSelectedPlace: (place) => set({ selectedPlace: place }),
  setLoading: (isLoading) => set({ isLoading }),
}))
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/store/__tests__/placesStore.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: add Zustand places store with CRUD operations"
```

---

## Task 11: Side Panel (Place List)

**Files:**
- Create: `src/components/sidebar/Sidebar.tsx`
- Create: `src/components/sidebar/PlaceCard.tsx`

**Step 1: Create PlaceCard component**

Create `src/components/sidebar/PlaceCard.tsx`:
```typescript
'use client'

import { useLocale, useTranslations } from 'next-intl'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

interface PlaceCardProps {
  place: Place
  onClick: () => void
}

export function PlaceCard({ place, onClick }: PlaceCardProps) {
  const locale = useLocale()
  const cityName = locale === 'ko' ? place.city_name_ko : place.city_name_en
  const country = locale === 'ko' ? place.country_ko : place.country_en

  return (
    <button
      onClick={onClick}
      className="w-full text-left p-3 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors flex items-center gap-3"
    >
      <span className="text-xl">{place.status === 'visited' ? '\u{1F451}' : '\u{2B50}'}</span>
      <div>
        <p className="font-medium text-sm">{cityName}</p>
        <p className="text-xs text-[var(--text-secondary)]">{country}</p>
      </div>
    </button>
  )
}
```

**Step 2: Create Sidebar component**

Create `src/components/sidebar/Sidebar.tsx`:
```typescript
'use client'

import { useTranslations } from 'next-intl'
import { usePlacesStore } from '@/store/placesStore'
import { PlaceCard } from './PlaceCard'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const t = useTranslations('sidebar')
  const { places, filter, setFilter, setSelectedPlace } = usePlacesStore()

  const filteredPlaces = places.filter((p) => {
    if (filter === 'all') return true
    return p.status === filter
  })

  return (
    <>
      {/* Backdrop (mobile) */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-[var(--panel-bg)] border-r border-[var(--border)] z-40 transform transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 space-y-4 h-full overflow-y-auto pt-16">
          <h2 className="font-bold font-mono text-lg">{t('allPlaces')}</h2>

          {/* Filter tabs */}
          <div className="flex gap-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg p-1">
            {(['all', 'visited', 'bucket'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  filter === f
                    ? 'bg-white dark:bg-neutral-700 shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {t(f === 'all' ? 'all' : f === 'visited' ? 'visitedOnly' : 'bucketOnly')}
              </button>
            ))}
          </div>

          {/* Place list */}
          <div className="space-y-1">
            {filteredPlaces.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] text-center py-8">
                {t('allPlaces')}
              </p>
            ) : (
              filteredPlaces.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  onClick={() => setSelectedPlace(place)}
                />
              ))
            )}
          </div>
        </div>
      </aside>
    </>
  )
}
```

**Step 3: Commit**

```bash
git add -A
git commit -m "feat: add sidebar with place list and filter tabs"
```

---

## Task 12: Main Page Assembly

**Files:**
- Create: `src/app/[locale]/page.tsx` (rewrite)
- Create: `src/components/layout/TopBar.tsx`
- Create: `src/components/layout/LanguageToggle.tsx`
- Create: `src/components/place/PlacePopup.tsx`

**Step 1: Create TopBar**

Create `src/components/layout/TopBar.tsx`:
```typescript
'use client'

import { ThemeToggle } from '@/components/theme/ThemeToggle'
import { LanguageToggle } from './LanguageToggle'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

interface TopBarProps {
  onMenuClick: () => void
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const t = useTranslations('auth')
  const router = useRouter()

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-[var(--panel-bg)]/80 backdrop-blur-md border-b border-[var(--border)] flex items-center justify-between px-4">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="p-2 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
          aria-label="Toggle menu"
        >
          <span className="text-lg">=</span>
        </button>
        <h1 className="text-xl font-bold font-mono tracking-tight">Let&apos;s Go</h1>
      </div>

      <div className="flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
        <button
          onClick={handleLogout}
          className="px-3 py-1.5 text-sm rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
        >
          {t('logout')}
        </button>
      </div>
    </header>
  )
}
```

**Step 2: Create LanguageToggle**

Create `src/components/layout/LanguageToggle.tsx`:
```typescript
'use client'

import { useLocale } from 'next-intl'
import { useUserPreferences } from '@/hooks/useUserPreferences'

export function LanguageToggle() {
  const locale = useLocale()
  const { updateLanguage } = useUserPreferences()

  return (
    <button
      onClick={() => updateLanguage(locale === 'en' ? 'ko' : 'en')}
      className="px-3 py-1.5 text-sm font-medium rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors font-mono"
    >
      {locale === 'en' ? '\uD55C' : 'EN'}
    </button>
  )
}
```

**Step 3: Create PlacePopup**

Create `src/components/place/PlacePopup.tsx`:
```typescript
'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']
type Photo = Database['public']['Tables']['photos']['Row']

interface PlacePopupProps {
  place: Place
  onClose: () => void
  onDelete: (id: string) => void
  onStatusChange: (id: string, status: 'visited' | 'bucket') => void
}

export function PlacePopup({ place, onClose, onDelete, onStatusChange }: PlacePopupProps) {
  const t = useTranslations('place')
  const locale = useLocale()
  const [photos, setPhotos] = useState<string[]>([])
  const cityName = locale === 'ko' ? place.city_name_ko : place.city_name_en
  const country = locale === 'ko' ? place.country_ko : place.country_en

  useEffect(() => {
    async function loadPhotos() {
      const supabase = createClient()
      const { data } = await supabase
        .from('photos')
        .select('storage_path')
        .eq('place_id', place.id)
        .order('display_order')

      if (data) {
        const urls = await Promise.all(
          data.map(async (photo) => {
            const { data: signedUrl } = await supabase.storage
              .from('photos')
              .createSignedUrl(photo.storage_path, 3600)
            return signedUrl?.signedUrl || ''
          })
        )
        setPhotos(urls.filter(Boolean))
      }
    }
    loadPhotos()
  }, [place.id])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-sm mx-4 bg-[var(--panel-bg)] rounded-2xl shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg">
              {place.status === 'visited' ? '\u{1F451}' : '\u{2B50}'} {cityName}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">{country}</p>
          </div>
          <button onClick={onClose} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            x
          </button>
        </div>

        {/* Photos */}
        {photos.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            {photos.map((url, i) => (
              <img key={i} src={url} alt="" className="w-24 h-24 rounded-lg object-cover flex-shrink-0" />
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          {place.status === 'bucket' && (
            <button
              onClick={() => onStatusChange(place.id, 'visited')}
              className="flex-1 py-2 text-sm rounded-lg bg-[var(--accent)] text-white hover:opacity-90 transition-opacity"
            >
              {t('editPlace')}
            </button>
          )}
          <button
            onClick={() => onDelete(place.id)}
            className="flex-1 py-2 text-sm rounded-lg border border-red-300 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
          >
            {t('deletePlace')}
          </button>
        </div>
      </div>
    </div>
  )
}
```

**Step 4: Assemble main page**

Rewrite `src/app/[locale]/page.tsx`:
```typescript
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { usePlacesStore } from '@/store/placesStore'
import { MapView } from '@/components/map/MapView'
import { TopBar } from '@/components/layout/TopBar'
import { Sidebar } from '@/components/sidebar/Sidebar'
import { AddPlaceModal } from '@/components/place/AddPlaceModal'
import { PlacePopup } from '@/components/place/PlacePopup'
import { useTranslations } from 'next-intl'
import type { Database } from '@/lib/database.types'

type Place = Database['public']['Tables']['places']['Row']

export default function HomePage() {
  const t = useTranslations('map')
  const { places, setPlaces, addPlace, removePlace, updatePlace, selectedPlace, setSelectedPlace } = usePlacesStore()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  // Load places on mount
  useEffect(() => {
    async function loadPlaces() {
      const supabase = createClient()
      const { data } = await supabase.from('places').select('*').order('created_at', { ascending: false })
      if (data) setPlaces(data)
    }
    loadPlaces()
  }, [setPlaces])

  const handleAddPlace = useCallback(async (data: {
    city: { latitude: number; longitude: number }
    cityNameEn: string
    cityNameKo: string
    countryEn: string
    countryKo: string
    status: 'visited' | 'bucket'
    photos: File[]
  }) => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: place, error } = await supabase.from('places').insert({
      user_id: user.id,
      city_name_en: data.cityNameEn,
      city_name_ko: data.cityNameKo,
      country_en: data.countryEn,
      country_ko: data.countryKo,
      latitude: data.city.latitude,
      longitude: data.city.longitude,
      status: data.status,
    }).select().single()

    if (error || !place) return

    // Upload photos if any
    if (data.photos.length > 0) {
      const formData = new FormData()
      formData.append('placeId', place.id)
      data.photos.forEach((photo) => formData.append('photos', photo))
      await fetch('/api/photos/upload', { method: 'POST', body: formData })
    }

    addPlace(place)
  }, [addPlace])

  const handleDelete = useCallback(async (id: string) => {
    const supabase = createClient()
    await supabase.from('places').delete().eq('id', id)
    removePlace(id)
    setSelectedPlace(null)
  }, [removePlace, setSelectedPlace])

  const handleStatusChange = useCallback(async (id: string, status: 'visited' | 'bucket') => {
    const supabase = createClient()
    await supabase.from('places').update({ status }).eq('id', id)
    updatePlace(id, { status })
  }, [updatePlace])

  const handleMarkerClick = useCallback((place: Place) => {
    setSelectedPlace(place)
  }, [setSelectedPlace])

  return (
    <div className="h-screen w-screen overflow-hidden">
      <TopBar onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Map */}
      <div className="absolute inset-0 pt-14">
        <MapView places={places} onMarkerClick={handleMarkerClick} />
      </div>

      {/* FAB */}
      <button
        onClick={() => setModalOpen(true)}
        className="fixed bottom-6 right-6 z-30 w-14 h-14 rounded-full bg-[var(--accent)] text-white shadow-lg hover:shadow-xl hover:scale-105 transition-all flex items-center justify-center text-2xl font-light"
      >
        +
      </button>

      {/* Modals */}
      <AddPlaceModal isOpen={modalOpen} onClose={() => setModalOpen(false)} onSubmit={handleAddPlace} />

      {selectedPlace && (
        <PlacePopup
          place={selectedPlace}
          onClose={() => setSelectedPlace(null)}
          onDelete={handleDelete}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  )
}
```

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: assemble main page with map, sidebar, top bar, and modals"
```

---

## Task 13: Font & Final Styling

**Files:**
- Modify: `src/app/[locale]/layout.tsx` (add JetBrains Mono font)
- Modify: `src/app/globals.css` (final polish)

**Step 1: Add JetBrains Mono via next/font**

Update layout to include:
```typescript
import { JetBrains_Mono, Inter } from 'next/font/google'

const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })
const inter = Inter({ subsets: ['latin'], variable: '--font-sans' })
```

Apply to `<body>` className: `${inter.variable} ${jetbrainsMono.variable} font-sans`

**Step 2: Update Tailwind config for font-mono**

In `tailwind.config.ts`, extend theme:
```typescript
fontFamily: {
  mono: ['var(--font-mono)', 'monospace'],
  sans: ['var(--font-sans)', 'sans-serif'],
}
```

**Step 3: Polish globals.css**

Add smooth transitions, scrollbar styling, and marker animations.

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: add JetBrains Mono font and final styling polish"
```

---

## Task 14: E2E Tests

**Files:**
- Create: `e2e/auth.spec.ts`
- Create: `e2e/add-place.spec.ts`
- Create: `e2e/full-journey.spec.ts`

**Step 1: Create auth E2E test**

Create `e2e/auth.spec.ts`:
```typescript
import { test, expect } from '@playwright/test'

test('redirects unauthenticated users to login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
})

test('login page shows OAuth buttons', async ({ page }) => {
  await page.goto('/en/login')
  await expect(page.getByText('Google')).toBeVisible()
  await expect(page.getByText('GitHub')).toBeVisible()
  await expect(page.getByText('Kakao')).toBeVisible()
})
```

**Step 2: Create add-place E2E test**

Create `e2e/add-place.spec.ts`:
```typescript
import { test, expect } from '@playwright/test'

// NOTE: These tests require a test user to be authenticated.
// Set up auth state in a global setup or use storage state.

test.describe('Add Place', () => {
  test.skip(true, 'Requires authenticated session - enable after auth setup')

  test('opens add place modal', async ({ page }) => {
    await page.goto('/en')
    await page.click('button:has-text("+")')
    await expect(page.getByText('Add Place')).toBeVisible()
  })

  test('searches for a city', async ({ page }) => {
    await page.goto('/en')
    await page.click('button:has-text("+")')
    await page.fill('input[placeholder*="Search"]', 'Seoul')
    await expect(page.getByText('Seoul')).toBeVisible({ timeout: 5000 })
  })
})
```

**Step 3: Create full journey E2E test**

Create `e2e/full-journey.spec.ts`:
```typescript
import { test, expect } from '@playwright/test'

test.describe('Full User Journey', () => {
  test.skip(true, 'Requires authenticated session - enable after auth setup')

  test('complete travel flow: add bucket -> visit -> upload photos -> switch language and theme', async ({ page }) => {
    await page.goto('/en')

    // 1. Add a bucket list place
    await page.click('button:has-text("+")')
    await page.fill('input[placeholder*="Search"]', 'Paris')
    await page.getByText('Paris').first().click()
    await page.getByText('Want to Visit').click()
    await page.getByText('Confirm').click()

    // 2. Verify star marker exists
    await expect(page.locator('.mapboxgl-canvas')).toBeVisible()

    // 3. Click the marker and change to visited
    // (marker interaction would be tested via map API in integration tests)

    // 4. Switch language to Korean
    await page.click('button:has-text("한")')
    await expect(page.getByText('장소 추가')).toBeVisible()

    // 5. Switch theme to dark
    await page.click('button[aria-label="Toggle theme"]')
    await expect(page.locator('html')).toHaveClass(/dark/)
  })
})
```

**Step 4: Commit**

```bash
git add -A
git commit -m "test: add E2E tests for auth, add place, and full user journey"
```

---

## Task 15: Rate Limiting & Security Hardening

**Files:**
- Create: `src/lib/rateLimit.ts`
- Modify: `src/app/api/photos/upload/route.ts` (add rate limiting)

**Step 1: Create rate limiter**

Create `src/lib/rateLimit.ts`:
```typescript
const rateLimitMap = new Map<string, { count: number; resetTime: number }>()

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(key)

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(key, { count: 1, resetTime: now + windowMs })
    return true
  }

  if (entry.count >= limit) {
    return false
  }

  entry.count++
  return true
}
```

**Step 2: Add rate limiting to upload route**

Add at the top of the POST handler:
```typescript
const clientIp = request.headers.get('x-forwarded-for') || 'unknown'
if (!rateLimit(`upload:${clientIp}`, 20, 60 * 1000)) {
  return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
}
```

**Step 3: Commit**

```bash
git add -A
git commit -m "feat: add rate limiting to API routes"
```

---

## Task 16: Deployment Configuration

**Files:**
- Create: `vercel.json`
- Update: `next.config.ts` (add image domains)

**Step 1: Create `vercel.json`**

```json
{
  "framework": "nextjs",
  "regions": ["icn1"]
}
```

Region `icn1` = Seoul, ideal for Korean users.

**Step 2: Update `next.config.ts`**

Add image remotePatterns for Supabase Storage:
```typescript
const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/**',
      },
      {
        protocol: 'https',
        hostname: 'api.mapbox.com',
        pathname: '/styles/v1/**',
      },
    ],
  },
}
```

**Step 3: Commit**

```bash
git add -A
git commit -m "feat: add Vercel deployment configuration"
```

---

## Summary

| Task | Description | Key Files |
|------|-------------|-----------|
| 1 | Project scaffolding | package.json, configs |
| 2 | Database schema & RLS | migrations, supabase clients |
| 3 | i18n setup | messages, next-intl config |
| 4 | Authentication | login page, OAuth, callback |
| 5 | Theme system | ThemeToggle, CSS variables |
| 6 | Map component | MapView, clustering, markers |
| 7 | City search | Geocoding, CitySearch |
| 8 | Add place modal | Modal, PhotoUploader |
| 9 | Photo upload API | Secure upload route |
| 10 | State management | Zustand store |
| 11 | Side panel | Sidebar, PlaceCard |
| 12 | Main page assembly | Page composition |
| 13 | Font & styling | JetBrains Mono, polish |
| 14 | E2E tests | Playwright test suites |
| 15 | Security hardening | Rate limiting |
| 16 | Deployment config | Vercel setup |
