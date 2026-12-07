'use client'

import { useLanguage } from '@/utils/language'
import type { Session } from '@/utils/api'
import OpenAICostBreakdown from './OpenAICostBreakdown'

export default function ConversationCosts({ session }: { session: Session }) {
  const { t } = useLanguage()
  if (!session.usage_tracked && !session.openai_usd && !session.openai_missing) {
    return <p className="my-3 text-sm text-gray-500">{t("OpenAI cost unavailable · before tracking")}</p>
  }

  return (
    <div className="my-4 border-t border-gray-200 pt-3">
      <p className="mb-2 text-sm font-medium text-gray-700">{t("Estimated OpenAI cost")}</p>
      <OpenAICostBreakdown
        costs={{ ...session, usd: session.openai_usd, missing: session.openai_missing }}
        beforeTracking={!session.usage_tracked}
      />
    </div>
  )
}
