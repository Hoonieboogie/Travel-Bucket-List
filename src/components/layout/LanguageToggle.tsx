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
