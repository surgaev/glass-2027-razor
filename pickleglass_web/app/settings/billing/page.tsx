import SettingsNav from '@/components/SettingsNav'

export default function SupportPage() {
  const donationUrl = process.env.NEXT_PUBLIC_DONATION_URL
  return (
    <div className="bg-stone-50 min-h-screen px-8 py-8">
      <SettingsNav active="support" />
      <section className="max-w-xl rounded-lg border border-gray-200 bg-white p-6">
        <p className="text-gray-700">If Glass helps with your meetings, you can support its development.</p>
        {donationUrl ? (
          <a className="mt-5 inline-block rounded-md bg-gray-900 px-4 py-2 text-white" href={donationUrl} target="_blank" rel="noopener noreferrer">Support Glass</a>
        ) : (
          <p className="mt-4 text-sm text-gray-600">A donation link has not been added yet.</p>
        )}
      </section>
    </div>
  )
}
