import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

const VALID_LOCALES = ['en', 'ko']

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  // `next` carries the locale-prefixed path the user came from, e.g. "/ko"
  const next = searchParams.get('next') ?? '/en'
  // Derive locale from `next`; default to 'en' if absent or invalid
  const locale = VALID_LOCALES.includes(next.split('/')[1]) ? next.split('/')[1] : 'en'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${origin}/${locale}`)
    }
  }

  return NextResponse.redirect(`${origin}/${locale}/login?error=auth`)
}
