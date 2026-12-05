'use client'

import { Menu, Bell } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAppBadge } from '../hooks/useAppBadge'
import { useNotifications } from '../hooks/useNotifications'
import { usePushSubscription } from '../hooks/usePushSubscription'
import NotificationCenter from './notifications/NotificationCenter'
import MenuDrawer from './MenuDrawer'

export default function TopNav() {
  const [userId, setUserId] = useState<string | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id)
    })
    return () => authListener.subscription.unsubscribe()
  }, [])

  const { notifications, unreadCount, loading, refetch, markAsRead, markAllAsRead } =
    useNotifications(userId)

  // App Badge는 "읽지 않은 Notification 개수" 기준
  useAppBadge(unreadCount)

  // 어느 페이지에 있든(로그인 직후부터) 푸시 구독이 되도록 여기서 호출
  usePushSubscription(userId)

  return (
    <div className="fixed top-0 inset-x-0 md:left-64 h-11 bg-white dark:bg-zinc-800 border-b border-gray-200 dark:border-zinc-700 z-40">
      {userId && (
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="메뉴 열기"
          className="md:hidden absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-gray-500 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-700 hover:text-gray-700 dark:hover:text-white transition"
        >
          <Menu size={20} strokeWidth={1.75} />
        </button>
      )}

      <img
        src="/logo/toray-logo.png"
        alt="TORAY"
        className="md:hidden h-5 w-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 dark:brightness-0 dark:invert"
      />

      {userId && (
        <button
          onClick={() => {
            if (!open) refetch()
            setOpen((v) => !v)
          }}
          // 하단 결재 탭 배지(결재 대기 수)와 숫자가 다를 수 있어, 이 배지가 무엇을 세는지 이름과 툴팁으로 밝힌다
          aria-label={unreadCount > 0 ? `알림, 읽지 않은 알림 ${unreadCount}건` : '알림'}
          title={unreadCount > 0 ? `읽지 않은 알림 ${unreadCount}건` : '알림'}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-gray-500 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-700 hover:text-gray-700 dark:hover:text-white transition"
        >
          <Bell size={20} strokeWidth={1.75} />
          {unreadCount > 0 && (
            <span className="absolute top-0 right-0 bg-red-600 text-white text-xs leading-none rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center font-bold">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {open && userId && (
        <NotificationCenter
          notifications={notifications}
          loading={loading}
          onMarkAsRead={markAsRead}
          onMarkAllAsRead={markAllAsRead}
          onClose={() => setOpen(false)}
        />
      )}

      {userId && <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />}
    </div>
  )
}
