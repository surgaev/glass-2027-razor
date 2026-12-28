'use client'

import { useLanguage } from '@/utils/language'
import { useState, useEffect } from 'react'
import { getUserProfile, updateUserProfile, checkApiKeyStatus, saveApiKey } from '@/utils/api'
import SettingsNav from '@/components/SettingsNav'

export default function SettingsPage() {
  const { t, language, save } = useLanguage()
  const [savingLanguage, setSavingLanguage] = useState(false)
  async function changeLanguage(next: 'en' | 'ru') {
    setSavingLanguage(true)
    setError('')
    try { await save(next) }
    catch { setError('Could not save the language. Try again.') }
    finally { setSavingLanguage(false) }
  }
  const [displayNameInput, setDisplayNameInput] = useState('')
  const [savedName, setSavedName] = useState('')
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null)
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getUserProfile().then(profile => {
      setDisplayNameInput(profile.display_name)
      setSavedName(profile.display_name)
    }).catch(() => setError('Could not load your local profile.'))
    checkApiKeyStatus().then(status => setHasApiKey(status.hasOpenAIKey))
      .catch(() => setError('Could not check your OpenAI key status.'))
  }, [])

  async function handleSaveApiKey() {
    setIsSaving(true)
    setError('')
    try {
      await saveApiKey(apiKeyInput.trim())
      setHasApiKey(true)
      setApiKeyInput('')
    } catch {
      setError('Could not save your OpenAI key. Check the key and try again.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleUpdateDisplayName() {
    setIsSaving(true)
    setError('')
    try {
      await updateUserProfile({ displayName: displayNameInput.trim() })
      setSavedName(displayNameInput.trim())
    } catch {
      setError('Could not save your name.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="bg-stone-50 min-h-screen px-8 py-8">
      <SettingsNav active="profile" />
      {error && <p role="alert" className="mb-4 text-red-700">{t(error)}</p>}
      <div className="space-y-6 max-w-3xl">
        <section className="bg-white border border-gray-200 rounded-lg p-6">
          <label htmlFor="interface-language" className="block text-lg font-semibold">{t("Interface language")}</label>
          <p className="my-2 text-sm text-gray-600">{t("Language for Glass and this dashboard.")}</p>
          <select id="interface-language" value={language} disabled={savingLanguage}
            onChange={event => changeLanguage(event.target.value as 'en' | 'ru')}
            className="border rounded-md px-3 py-2 text-gray-900">
            <option value="en" lang="en">English</option>
            <option value="ru" lang="ru">Русский</option>
          </select>
        </section>
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-1">{t("Display Name")}</h3>
              <p className="text-sm text-gray-600 mb-4">{t("Enter your full name or a display name you're comfortable using.")}</p>
              <div className="max-w-sm">
                 <input
                    type="text"
                    id="display-name"
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm text-black"
                    maxLength={32}
                  />
                  <p className="text-xs text-gray-500 mt-2">{t("You can use up to 32 characters.")}</p>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-200 flex justify-end">
                <button
                    onClick={handleUpdateDisplayName}
                    disabled={isSaving || !displayNameInput || displayNameInput === savedName}
                    className="px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gray-800 hover:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-900 disabled:opacity-50"
                  >{t("Update")} </button>
              </div>
            </div>

              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-1">OpenAI API</h3>
                <p className="text-sm text-gray-600 mb-4">{t("Glass uses this key when you select OpenAI for summaries, Ask, or transcription. Local TinyASR, Whisper and Ollama run on your Mac without an API key.")} </p>
                
                <a href="/settings/usage" className="mb-4 inline-block text-sm font-medium underline">{t("View API usage and balances")}</a>
                <div className="max-w-sm">
                  <label htmlFor="api-key" className="block text-sm font-medium text-gray-700 mb-1">{t("API Key")} </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      id="api-key"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      className="flex-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm text-black"
                      placeholder={t("Enter new API key or existing API key")}
                    />
                  </div>
                  {hasApiKey === null ? null : hasApiKey ? (
                    <p className="text-xs text-green-600 mt-2">{t("Your OpenAI key is saved.")}</p>
                  ) : (
                    <p className="text-xs text-gray-500 mt-2">{t("No OpenAI key saved.")}</p>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-gray-200 flex justify-end">
                   <button
                      onClick={handleSaveApiKey}
                      disabled={isSaving || !apiKeyInput}
                      className="px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gray-800 hover:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-900 disabled:opacity-50"
                    >
                      {isSaving ? t('Saving...') : t('Save')}
                    </button>
                </div>
              </div>

      </div>
    </div>
  )
}
