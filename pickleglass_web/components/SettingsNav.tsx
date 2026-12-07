'use client'

import { useLanguage } from '@/utils/language'
import Link from 'next/link'

const sections = [
  { id: 'profile', name: 'Local profile', href: '/settings' },
  { id: 'privacy', name: 'Data & privacy', href: '/settings/privacy' },
  { id: 'usage', name: 'API usage', href: '/settings/usage' },
] as const

export default function SettingsNav({ active }: { active: typeof sections[number]['id'] }) {
  const { t } = useLanguage()
  return (
    <>
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t(sections.find(section => section.id === active)?.name || '')}</h1>
      <nav aria-label={t("Settings")} className="flex flex-wrap gap-x-6 gap-y-2 mb-8">
        {sections.map(section => (
          <Link key={section.id} href={section.href} aria-current={active === section.id ? 'page' : undefined}
            className={`py-2 border-b-2 text-sm ${active === section.id ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>
            {t(section.name)}
          </Link>
        ))}
      </nav>
    </>
  )
}
