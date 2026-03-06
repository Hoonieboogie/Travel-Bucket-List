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
      await supabase.from('profiles').update({ preferred_theme: theme } as never).eq('id', user.id)
    }
  }, [setTheme])

  const updateLanguage = useCallback(async (language: 'ko' | 'en') => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase.from('profiles').update({ preferred_language: language } as never).eq('id', user.id)
    }
    const segments = pathname.split('/')
    segments[1] = language
    router.push(segments.join('/'))
  }, [router, pathname])

  return { updateTheme, updateLanguage }
}
