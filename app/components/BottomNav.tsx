'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabase'
import { Clock, BarChart3, Users, ClipboardCheck } from 'lucide-react'
import { useMyAffiliations } from '../hooks/useMyAffiliations'
import { useGuardedRouter } from '../lib/navGuard'

export default function BottomNav() {
  // 저장하지 않은 입력이 있는 화면에서 나갈 때 그 화면의 확인창을 거친다
  const nav = useGuardedRouter()
  const pathname = usePathname()
  const [pendingCount, setPendingCount] = useState(0)
  const { items: affiliations } = useMyAffiliations()

  useEffect(() => {
    const fetchPending = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return
      const { count } = await supabase
        .from('approval_requests')
        .select('id', { count: 'exact' })
        .eq('approver_id', user.id)
        .eq('status', 'pending')
      setPendingCount(count || 0)
    }
    fetchPending()
  }, [pathname])

  const tabs = [
    { label: '근무기록', path: '/', Icon: Clock },
    { label: '리포트', path: '/report', Icon: BarChart3 },
    { label: '내 소속', path: '/team', Icon: Users },
    { label: '결재', path: '/approval', Icon: ClipboardCheck },
  ]

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 h-20 bg-white dark:bg-zinc-800 border-t border-gray-200 dark:border-zinc-700 z-50">
      <div className="max-w-2xl mx-auto flex h-full">
        {tabs.map((tab) => {
          const isActive =
            pathname === tab.path || (tab.path !== '/' && pathname.startsWith(tab.path))
          return (
            <button
              key={tab.path}
              aria-current={isActive ? 'page' : undefined}
              onClick={() =>
                // 소속이 정확히 1개면 /team을 거치지 않고 그 소속으로 바로 간다.
                // (여러 개면 /team이 기존 우선순위대로 보내주므로 그대로 /team으로 간다.)
                nav.push(
                  tab.path === '/team' && affiliations.length === 1 ? affiliations[0].path : tab.path
                )
              }
              className={`flex-1 h-full pt-2 flex flex-col items-center justify-start gap-0.5 transition relative ${
                isActive
                  ? 'text-brand-700 dark:text-brand-400'
                  : 'text-gray-500 dark:text-zinc-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              <span className="relative">
                <tab.Icon size={22} strokeWidth={1.75} />
                {tab.path === '/approval' && pendingCount > 0 && (
                  // 숫자만 읽히면 "2 결재"가 되므로 화면 낭독기에는 뜻을 함께 읽어 준다
                  <span
                    title={`결재 대기 ${pendingCount}건`}
                    className="absolute -top-1.5 -right-2.5 bg-red-600 text-white text-xs leading-none rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center font-bold"
                  >
                    <span aria-hidden="true">{pendingCount > 9 ? '9+' : pendingCount}</span>
                    <span className="sr-only">대기 {pendingCount}건,</span>
                  </span>
                )}
              </span>
              <span className="text-xs font-medium">{tab.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
