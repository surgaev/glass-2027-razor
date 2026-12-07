'use client'

import { useLanguage } from '@/utils/language'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function Home() {
  const { t } = useLanguage()
  const router = useRouter()

  useEffect(() => {
    router.replace('/activity?view=meetings')
  }, [router])

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">{t("Loading...")}</p>
      </div>
    </div>
  )
} 