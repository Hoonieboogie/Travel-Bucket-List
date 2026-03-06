import { useTranslations } from 'next-intl'
import { LoginButton } from '@/components/auth/LoginButton'

export default function LoginPage() {
  const t = useTranslations('auth')

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--panel-bg)' }}>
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
          <LoginButton provider="github" label={t('loginWith', { provider: 'GitHub' })} />
          <LoginButton provider="kakao" label={t('loginWith', { provider: 'Kakao' })} />
        </div>
      </div>
    </div>
  )
}
