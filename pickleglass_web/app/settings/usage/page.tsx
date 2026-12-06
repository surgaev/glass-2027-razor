'use client'

import { useEffect, useState } from 'react'
import SettingsNav from '@/components/SettingsNav'
import { apiCall, type OpenAICategoryCosts } from '@/utils/api'
import OpenAICostBreakdown from '@/components/OpenAICostBreakdown'

type Spend = OpenAICategoryCosts & { usd: number, missing: number, trackingSince: number, monthStart: number }
type Balance = { status: 'unconfigured' | 'unavailable' | 'forbidden' | 'invalid' } | {
  status: 'available', checkedAt: number,
  projects: { name: string, balances: { amount: number, units: string }[] }[],
}

async function readBilling<T>(path: string): Promise<T> {
  const response = await apiCall(path)
  if (!response.ok) throw new Error('Billing request failed')
  return response.json()
}

function BalanceResult({ balance }: { balance: Balance | null }) {
  if (!balance) return <p>Checking balance…</p>
  switch (balance.status) {
    case 'unconfigured': return <p>No Deepgram API key saved.</p>
    case 'forbidden': return <p>Your Deepgram key does not have permission to read billing.</p>
    case 'invalid': return <p>Deepgram did not accept the saved API key.</p>
    case 'unavailable': return <p>Could not reach Deepgram billing. Try again later.</p>
    case 'available': return <>
      {balance.projects.length === 0 && <p>No projects available for this key.</p>}
      {balance.projects.map((project, i) => <div key={i} className="mb-2"><p>{project.name}</p>
        {project.balances.length ? project.balances.map((b, j) => <p key={j} className="font-medium">{b.amount} {b.units}</p>) : <p>No balance reported.</p>}
      </div>)}
      <p className="text-sm">Checked at {new Date(balance.checkedAt).toLocaleTimeString('en-US')}</p>
    </>
  }
}

export default function UsagePage() {
  const [spend, setSpend] = useState<Spend | null>(null)
  const [spendError, setSpendError] = useState(false)
  const [balance, setBalance] = useState<Balance | null>(null)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    setSpendError(false)
    setBalance(null)
    readBilling<Spend>('/api/user/openai-spend').then(data => { if (active) setSpend(data) })
      .catch(() => { if (active) setSpendError(true) })
    readBilling<Balance>('/api/user/deepgram-balance').then(data => { if (active) setBalance(data) })
      .catch(() => { if (active) setBalance({ status: 'unavailable' }) })
    return () => { active = false }
  }, [revision])
  return <main className="min-h-screen bg-stone-50 px-8 py-8 text-gray-900">
    <SettingsNav active="usage" />
    <div className="max-w-2xl space-y-5">
      <section className="rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-semibold">OpenAI spending in Glass</h2>
        {spendError ? <p role="alert">Could not read local usage.</p> : spend ? <>
          <p className="mt-3 text-sm text-gray-600">{new Date(spend.monthStart * 1000).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} · month to date</p>
          <div className="my-4">
            <OpenAICostBreakdown costs={spend} showZeroTranscription />
          </div>
          <p className="text-sm text-gray-600">Tracking started {new Date(spend.trackingSince * 1000).toLocaleDateString('en-US', {year: 'numeric', month: 'short', day: 'numeric'})}. Estimates use reported tokens for summaries and Ask, and audio sent for transcription. Local Whisper and Ollama add $0.</p>
          {spend.missing > 0 && <p className="mt-1 text-sm text-gray-600">Requests without usage or a known rate are excluded.</p>}
        </> : <p>Loading local usage…</p>}
        <a href="https://platform.openai.com/settings/organization/billing/overview" target="_blank" rel="noopener noreferrer" className="mt-4 inline-block rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white">Balance and top up ↗</a>
      </section>
      <section className="rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="mb-3 text-lg font-semibold">Deepgram project balance</h2>
        <BalanceResult balance={balance} />
      </section>
      <button type="button" className="text-sm font-medium underline" onClick={() => setRevision(n => n + 1)}>Refresh usage and balances</button>
    </div>
  </main>
}
