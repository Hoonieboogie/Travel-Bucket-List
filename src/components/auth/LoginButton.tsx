'use client'

import { createClient } from '@/lib/supabase/client'
import { useLocale } from 'next-intl'

type Provider = 'google' | 'github' | 'kakao'

const providerIcons: Record<Provider, string> = {
  google: 'G',
  github: 'GH',
  kakao: 'K',
}

const providerColors: Record<Provider, string> = {
  google: 'hover:border-red-400',
  github: 'hover:border-gray-400',
  kakao: 'hover:border-yellow-400',
}

export function LoginButton({ provider, label }: { provider: Provider; label: string }) {
  const locale = useLocale()

  const handleLogin = async () => {
    const supabase = createClient()
    // Pass current locale as `next` so the callback redirects to the right locale
    const redirectTo = `${window.location.origin}/auth/callback?next=/${locale}`
    await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined,
      },
    })
  }

  return (
    <button
      onClick={handleLogin}
      className={`flex items-center justify-center gap-3 w-full px-6 py-3 rounded-lg border border-[var(--border)] bg-[var(--panel-bg)] text-[var(--text-primary)] ${providerColors[provider]} transition-colors text-sm font-medium`}
    >
      <span data-testid={`icon-${provider}`} className="text-lg font-bold">
        {providerIcons[provider]}
      </span>
      {label}
    </button>
  )
}
