import SettingsNav from '@/components/SettingsNav'

export default function PrivacyPage() {
  return (
    <div className="bg-stone-50 min-h-screen px-8 py-8">
      <SettingsNav active="privacy" />
      <div className="max-w-3xl space-y-6 text-gray-700">
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Where your meetings are stored</h2>
          <p>Glass saves transcripts, summaries, and Ask history in a SQLite database on your Mac. In Finder, press ⌘⇧G and paste this folder path.</p>
          <code className="block my-3 break-all rounded bg-white border border-gray-200 p-3">~/Library/Application Support/Glass 2027 Razor/</code>
          <p>The database file is <code>pickleglass.db</code>. This dashboard runs on localhost.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">What runs on your Mac</h2>
          <p>Whisper Turbo transcribes microphone and system audio on your Mac. When you select a local Ollama model, it processes the transcript for summaries, or your question and its context for Ask, including a screenshot when available.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">What a cloud provider receives</h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>Cloud transcription sends microphone and system audio to the speech provider. Live captions use incoming audio as you speak. Turn-based transcription returns text after each utterance.</li>
            <li>For a summary, the provider receives the transcript excerpts and any previous summary used as context.</li>
            <li>For Ask, the provider receives your question, available conversation context, and a screenshot when captured. For both summaries and Ask, Glass includes the instructions from your active preset.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
