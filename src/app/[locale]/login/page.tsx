import { getTranslations, setRequestLocale } from 'next-intl/server'
import { LoginButton } from '@/components/auth/LoginButton'
import { DriftingCities } from '@/components/auth/DriftingCities'

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('auth')

  return (
    <div className="relative min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--panel-bg)' }}>
      <DriftingCities />
      <div className="w-full max-w-sm p-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold font-mono tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Let&apos;s Go
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('login')}
          </p>
        </div>
        <div className="space-y-3">
          <LoginButton provider="google" label={t('loginWith', { provider: 'Google' })} />
        </div>
      </div>
    </div>
  )
}
