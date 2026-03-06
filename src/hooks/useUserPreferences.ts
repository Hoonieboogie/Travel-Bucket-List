'use client'

import { createClient } from '@/lib/supabase/client'
import { useRouter, usePathname } from 'next/navigation'
import { useCallback } from 'react'

export function useUserPreferences() {
  const router = useRouter()
  const pathname = usePathname()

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

  return { updateLanguage }
}
