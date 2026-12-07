'use client'

import { useLanguage } from '@/utils/language'
import type { OpenAICategoryCosts } from '@/utils/api'
import { formatEstimate } from '@/utils/spend'

type Props = {
  costs: OpenAICategoryCosts & { usd?: number, missing?: number }
  beforeTracking?: boolean
  showZeroTranscription?: boolean
}

export default function OpenAICostBreakdown({ costs, beforeTracking, showZeroTranscription }: Props) {
  const { t, locale } = useLanguage()
  function amount(usd?: number, missing?: number) {
    const incomplete = beforeTracking || Boolean(missing)
    if (usd == null || (incomplete && usd === 0)) return t('Unavailable')
    return formatEstimate(usd, 8, locale) + (incomplete ? t(' · partial') : '')
  }

  const rows = [
    { label: 'Summary', value: amount(costs.summary_usd, costs.summary_missing) },
    { label: 'Ask', value: amount(costs.ask_usd, costs.ask_missing) },
  ]
  if (showZeroTranscription || costs.transcription_usd || costs.transcription_missing) {
    rows.push({ label: 'Transcription', value: amount(costs.transcription_usd, costs.transcription_missing) })
  }
  rows.push({ label: 'Total', value: amount(costs.usd, costs.missing) })

  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
      {rows.map(({ label, value }) => (
        <div key={label}>
          <dt className="text-gray-500">{t(label)}</dt>
          <dd className={`tabular-nums text-gray-900 ${label === 'Total' ? 'font-semibold' : ''}`}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
