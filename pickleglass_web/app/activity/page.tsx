'use client'

import { useLanguage } from '@/utils/language'
import { Suspense, useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import ConversationCosts from '@/components/ConversationCosts'
import { useRedirectIfNotAuth } from '@/utils/auth'
import {
  UserProfile,
  Session,
  getSessions,
  deleteSession,
} from '@/utils/api'

function ActivityList() {
  const { t, locale } = useLanguage()
  const meetingsOnly = useSearchParams().get('view') === 'meetings';
  const userInfo = useRedirectIfNotAuth() as UserProfile | null;
  const [sessions, setSessions] = useState<Session[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchSessions = async () => {
    try {
      const fetchedSessions = await getSessions();
      setSessions(fetchedSessions);
    } catch (error) {
      console.error('Failed to fetch conversations:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchSessions()
  }, [])

  if (!userInfo) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">{t("Loading...")}</p>
        </div>
      </div>
    )
  }

  const visibleSessions = meetingsOnly ? sessions.filter(session => session.session_type === 'listen') : sessions;

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return t('Good morning')
    if (hour < 18) return t('Good afternoon')
    return t('Good evening')
  }

  const handleDelete = async (sessionId: string) => {
    if (!window.confirm('Are you sure you want to delete this activity? This cannot be undone.')) return;
    setDeletingId(sessionId);
    try {
      await deleteSession(sessionId);
      setSessions(sessions => sessions.filter(s => s.id !== sessionId));
    } catch (error) {
      alert(t('Failed to delete activity.'));
      console.error(error);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-8 py-12">
        {meetingsOnly ? <h1 className="text-2xl font-semibold text-gray-900 mb-8">{t("Meeting Notes")}</h1> : <div className="text-center mb-12">
          <h1 className="text-2xl text-gray-600">
            {getGreeting()}, {userInfo.display_name}
          </h1>
        </div>}
        <div>
          {!meetingsOnly && <h2 className="text-2xl font-semibold text-gray-900 mb-8 text-center">{t("Your Past Activity")} </h2>}
          {isLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">{t("Loading conversations...")}</p>
            </div>
          ) : visibleSessions.length > 0 ? (
            <div className="space-y-4">
              {visibleSessions.map((session) => (
                <div key={session.id} className="block bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <Link href={{ pathname: '/activity/details', query: meetingsOnly ? { sessionId: session.id, from: 'meetings' } : { sessionId: session.id } }} className="text-lg font-medium text-gray-900 hover:underline">
                        {session.title || `${t('Conversation')} - ${new Date(session.started_at * 1000).toLocaleDateString(locale)}`}
                      </Link>
                      <div className="text-sm text-gray-500">
                        {new Date(session.started_at * 1000).toLocaleString(locale)}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(session.id)}
                      disabled={deletingId === session.id}
                      className={`ml-4 px-3 py-1 rounded text-xs font-medium border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 transition-colors ${deletingId === session.id ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {deletingId === session.id ? t('Deleting...') : t('Delete')}
                    </button>
                  </div>
                  <ConversationCosts session={session} />
                  {!meetingsOnly && <span className={`capitalize inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${session.session_type === 'listen' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}`}>
                    {t(session.session_type || 'ask')}
                  </span>}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center bg-white rounded-lg p-12">
              <p className="text-gray-500 mb-4">
                {meetingsOnly ? t('No meeting notes yet. Use Listen in Glass to record your first meeting.') : t('No conversations yet. Start a conversation in the desktop app to see your activity here.')}
              </p>
              {!meetingsOnly && <div className="text-sm text-gray-400">{t("💡 Tip: Use the desktop app to have AI-powered conversations that will appear here automatically.")} </div>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ActivityPage() {
  const { t, locale } = useLanguage()
  return (
    <Suspense fallback={<p className="p-8 text-gray-600">{t("Loading...")}</p>}>
      <ActivityList />
    </Suspense>
  )
}
