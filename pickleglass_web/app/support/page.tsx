'use client'

import { useLanguage } from '@/utils/language'
import Image from 'next/image'
import { useState } from 'react'

const tonAddress = 'UQC_0QGpF97iaG2i_bQLLW2WiaGGj0xKY5ooiTeAPI3KNUix'

export default function SupportPage() {
  const { t } = useLanguage()
  const donationUrl = process.env.NEXT_PUBLIC_DONATION_URL
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(tonAddress)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
  }

  return (
    <div className="bg-stone-50 min-h-screen px-4 py-8 sm:px-8">
      <h1 className="mb-6 text-3xl font-bold text-gray-900">{t("Support the project")}</h1>
      <section className="max-w-xl rounded-lg border border-gray-200 bg-white p-6">
        <p className="text-gray-700">{t("If Glass helps with your meetings, you can support its development.")}</p>
        <div className="mt-5 border-t border-gray-200 pt-5">
          <h2 className="text-lg font-semibold text-gray-900">{t("USDT · TON network")}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <div className="rounded-md border border-gray-200 bg-white p-3">
              <Image src="/usdt-ton.png" alt={t("QR code for the USDT donation address on TON")} width={179} height={176} />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <code className="block select-all break-all text-sm leading-6 text-gray-900">{tonAddress}</code>
              <button type="button" onClick={copyAddress} onBlur={() => setCopyStatus('idle')}
                className="mt-3 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700">{t("Copy address")} </button>
              <p role="status" className="mt-2 text-sm text-gray-600">
                {copyStatus === 'copied' && 'Address copied'}
                {copyStatus === 'error' && 'Select the address above and copy it manually.'}
              </p>
            </div>
          </div>
        </div>
        {donationUrl && (
          <a className="mt-5 inline-block rounded-md bg-gray-900 px-4 py-2 text-white" href={donationUrl} target="_blank" rel="noopener noreferrer">{t("Support Glass")}</a>
        )}
      </section>
    </div>
  )
}
