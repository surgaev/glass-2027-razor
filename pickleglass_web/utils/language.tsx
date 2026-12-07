'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { apiCall } from './api'
import russian from './ru.json'

export type InterfaceLanguage = 'en' | 'ru'
const dictionary: Record<string, string> = russian
export function translate(language: InterfaceLanguage, message: string) {
  return language === 'ru' ? dictionary[message] ?? message : message
}

const LanguageContext = createContext<{
  language: InterfaceLanguage
  save: (language: InterfaceLanguage) => Promise<void>
}>({ language: 'en', save: async () => { throw new Error('Language settings unavailable') } })

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<InterfaceLanguage>('en')
  const revision = useRef(0)
  const saving = useRef(false)
  const refresh = useCallback(async () => {
    if (saving.current) return
    const request = ++revision.current
    try {
      const response = await apiCall('/api/user/interface-language', { cache: 'no-store' })
      if (!response.ok) return
      const result = await response.json()
      if (request === revision.current && ['en', 'ru'].includes(result.language)) setLanguage(result.language)
    } catch { /* The desktop service can still be starting. Retry on focus. */ }
  }, [])

  useEffect(() => {
    void refresh()
    const channel = new BroadcastChannel('glass-interface-language')
    channel.onmessage = refresh
    window.addEventListener('focus', refresh)
    return () => { revision.current++; channel.close(); window.removeEventListener('focus', refresh) }
  }, [refresh])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = translate(language, 'Razor · Meeting Notes')
  }, [language])

  async function save(next: InterfaceLanguage) {
    ++revision.current
    saving.current = true
    try {
      const response = await apiCall('/api/user/interface-language', { method: 'PUT', body: JSON.stringify({ language: next }) })
      if (!response.ok || (await response.json()).language !== next) throw new Error('Language update failed')
      setLanguage(next)
      const channel = new BroadcastChannel('glass-interface-language')
      channel.postMessage(next)
      channel.close()
    } finally { saving.current = false }
  }
  return <LanguageContext.Provider value={{ language, save }}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const { language, save } = useContext(LanguageContext)
  const t = useCallback((message: string) => translate(language, message), [language])
  return { language, locale: language === 'ru' ? 'ru-RU' : 'en-US', t, save }
}
