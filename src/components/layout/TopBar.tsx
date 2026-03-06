'use client'

import { LanguageToggle } from './LanguageToggle'
import { createClient } from '@/lib/supabase/client'
import { useTranslations, useLocale } from 'next-intl'

interface TopBarProps {
  onMenuClick: () => void
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const t = useTranslations('auth')
  const locale = useLocale()

  const handleLogout = async () => {
    const supabase = createClient()
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Sign out error:', error.message)
    }
    window.location.href = `/${locale}/login`
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-[var(--panel-bg)]/80 backdrop-blur-md border-b border-[var(--border)] flex items-center justify-between px-4">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="p-2 rounded-lg hover:bg-neutral-200 transition-colors"
          aria-label="Toggle menu"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="6" x2="21" y2="6"/>
            <line x1="3" y1="12" x2="21" y2="12"/>
            <line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>
        <h1 className="text-xl font-bold font-mono tracking-tight">Let&apos;s Go</h1>
      </div>

      <div className="flex items-center gap-2">
        <LanguageToggle />
        <button
          onClick={handleLogout}
          className="px-3 py-1.5 text-sm rounded-lg hover:bg-neutral-200 transition-colors"
        >
          {t('logout')}
        </button>
      </div>
    </header>
  )
}
