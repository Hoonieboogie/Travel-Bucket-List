import { useTranslations } from 'next-intl'

export default function HomePage() {
  const t = useTranslations('common')

  return (
    <div className="min-h-screen flex items-center justify-center">
      <h1 className="text-4xl font-bold font-mono">{t('appName')}</h1>
    </div>
  )
}
