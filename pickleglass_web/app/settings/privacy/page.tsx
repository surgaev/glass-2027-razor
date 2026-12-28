'use client'

import { useLanguage } from '@/utils/language'
import SettingsNav from '@/components/SettingsNav'

export default function PrivacyPage() {
  const { t } = useLanguage()
  return (
    <div className="bg-stone-50 min-h-screen px-8 py-8">
      <SettingsNav active="privacy" />
      <div className="max-w-3xl space-y-6 text-gray-700">
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">{t("Where your meetings are stored")}</h2>
          <p>{t("Glass saves transcripts, summaries, and Ask history in a SQLite database on your Mac. In Finder, press ⌘⇧G and paste this folder path.")}</p>
          <code className="block my-3 break-all rounded bg-white border border-gray-200 p-3">~/Library/Application Support/Glass 2027 Razor/</code>
          <p>{t("The database file is")} <code>pickleglass.db</code>{t(". This dashboard runs on localhost.")}</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">{t("What runs on your Mac")}</h2>
          <p>{t("TinyASR Fast transcribes microphone and system audio on your Mac by default. Optional Whisper Turbo and both hybrid modes also run locally. When you select a local Ollama model, it processes the transcript for summaries, or your question and its context for Ask, including a screenshot only when you choose to attach one.")}</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">{t("What a cloud provider receives")}</h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>{t("Cloud transcription sends microphone and system audio to the speech provider. Live captions use incoming audio as you speak. Turn-based transcription returns text after each utterance.")}</li>
            <li>{t("OpenAI transcription also receives Russian and English language hints and the terms in your OpenAI speech glossary. To disable the glossary, clear it in the Glass menu and save.")}</li>
            <li>{t("For a summary, the provider receives the transcript excerpts and any previous summary used as context.")}</li>
            <li>{t("For Ask, the provider receives your question, available conversation context, and a screenshot only if you select Attach screenshot or use the screenshot shortcut. For both summaries and Ask, Glass includes the instructions from your active preset.")}</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
