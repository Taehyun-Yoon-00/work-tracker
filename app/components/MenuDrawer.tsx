'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '../lib/supabase'
import { useCurrentProfile } from '../hooks/useCurrentProfile'
import { useMyAffiliations } from '../hooks/useMyAffiliations'
import {
  SIDEBAR_GROUPS,
  SIDEBAR_FOOTER_ITEMS,
  SidebarItem,
  hasSidebarPermission,
} from '../lib/sidebarConfig'
import { X, LogOut, ChevronDown } from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import { runGuarded, useGuardedRouter } from '../lib/navGuard'

interface MenuDrawerProps {
  open: boolean
  onClose: () => void
}

function isActivePath(pathname: string, itemPath: string) {
  if (itemPath === '/') return pathname === '/'
  return pathname === itemPath || pathname.startsWith(itemPath + '/')
}

export default function MenuDrawer({ open, onClose }: MenuDrawerProps) {
  const router = useRouter()
  // 메뉴 이동·로그아웃은 저장하지 않은 입력이 있는 화면의 가드를 거친다
  const nav = useGuardedRouter()
  const pathname = usePathname()
  const { name, email, isMaster, isTeamLeaderOrAbove, isOrgManager, isDashboardDelegate } =
    useCurrentProfile()
  const { items: affiliations } = useMyAffiliations()
  const [mounted, setMounted] = useState(false)
  const [affiliationsOpen, setAffiliationsOpen] = useState(false)

  // 드로어를 document.body에 포탈로 렌더링 — TopNav(z-40)의 스태킹 컨텍스트 안에 갇히면
  // 형제 요소인 BottomNav(z-50)에게 항상 가려지므로, 최상위로 빼내야 z-index가 제대로 먹는다.
  useEffect(() => setMounted(true), [])

  const hasPermission = (item: SidebarItem) =>
    hasSidebarPermission(item, {
      isMaster,
      isTeamLeaderOrAbove,
      isOrgManager,
      isDashboardDelegate,
    })

  // 저장하지 않은 입력이 있는 화면이면 확인창을 먼저 거친다
  const handleLogout = () => {
    onClose()
    runGuarded('/login', async () => {
      await supabase.auth.signOut({ scope: 'local' })
      router.push('/login')
    })
  }

  const renderItem = (item: SidebarItem) => {
    if (!hasPermission(item)) return null
    if (item.path === '/team' && affiliations.length > 1) {
      const anyChildActive = affiliations.some((a) => isActivePath(pathname, a.path))
      const isOpen = affiliationsOpen || anyChildActive
      return (
        <div key={item.path}>
          <button
            onClick={() => setAffiliationsOpen((v) => !v)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition ${
              anyChildActive
                ? 'bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-300 font-medium'
                : 'text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-700'
            }`}
          >
            <span className="shrink-0">
              <item.icon size={18} strokeWidth={1.75} />
            </span>
            <span className="truncate flex-1 text-left">{item.label}</span>
            <ChevronDown
              size={14}
              strokeWidth={2}
              className={`shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {isOpen && (
            <div className="ml-6 pl-3 border-l-2 border-gray-100 dark:border-zinc-700 mt-0.5 space-y-0.5">
              {affiliations.map((a) => {
                const active = isActivePath(pathname, a.path)
                return (
                  <button
                    key={a.key}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      onClose()
                      nav.push(a.path)
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[13px] truncate transition ${
                      active
                        ? 'bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-300 font-medium'
                        : 'text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-700/50'
                    }`}
                  >
                    {a.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )
    }
    const active = isActivePath(pathname, item.path)
    // 소속이 정확히 1개면 /team을 거치지 않고 그 소속으로 바로 간다. (그 외에는 기존처럼 /team)
    const target = item.path === '/team' && affiliations.length === 1 ? affiliations[0].path : item.path
    return (
      <button
        key={item.path}
        aria-current={active ? 'page' : undefined}
        onClick={() => {
          onClose()
          nav.push(target)
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition ${
          active
            ? 'bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-300 font-medium'
            : 'text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-700'
        }`}
      >
        <span className="shrink-0">
          <item.icon size={18} strokeWidth={1.75} />
        </span>
        <span className="truncate">{item.label}</span>
      </button>
    )
  }

  if (!mounted) return null

  return createPortal(
    <>
      {/* 배경 딤 */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-gray-950/70 backdrop-blur-[6px] z-[110] transition-opacity ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* 슬라이드 패널 */}
      <div
        className={`fixed top-0 left-0 bottom-0 w-72 max-w-[80vw] bg-white dark:bg-zinc-800 z-[120] shadow-xl transform transition-transform duration-200 ease-out flex flex-col ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-20 flex items-center justify-between px-4 border-b border-gray-100 dark:border-zinc-700 shrink-0">
          <img src="/logo/toray-logo.png" alt="TORAY" className="h-5 w-auto dark:brightness-0 dark:invert" />
          <button
            onClick={onClose}
            aria-label="메뉴 닫기"
            className="w-8 h-8 flex items-center justify-center rounded-full text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-700"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* 메뉴 그룹 */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {SIDEBAR_GROUPS.map((group, idx) => {
            const visibleItems = group.items.filter(hasPermission)
            if (visibleItems.length === 0) return null
            return (
              <div key={idx}>
                {group.title && (
                  <p className="px-3 mb-1.5 text-[11px] font-semibold text-gray-500 dark:text-zinc-400 tracking-wide">
                    {group.title}
                  </p>
                )}
                <div className="space-y-0.5">{visibleItems.map(renderItem)}</div>
              </div>
            )
          })}
        </nav>

        {/* 하단: 프로필 + 마이페이지/관리자 + 로그아웃
            모바일에서는 화면 맨 아래에 너무 붙어 있어 로그아웃 버튼 높이(24px)만큼 위로 띄운다.
            (pb-3 → pb-9) */}
        <div className="border-t border-gray-100 dark:border-zinc-700 px-3 pt-3 pb-9 shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 mb-1">
            <p className="flex-1 min-w-0 text-sm font-medium text-gray-700 dark:text-zinc-200 truncate">
              {name || email}
            </p>
            <ThemeToggle />
          </div>

          <div className="space-y-0.5">{SIDEBAR_FOOTER_ITEMS.map(renderItem)}</div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-700 hover:text-gray-600 dark:hover:text-zinc-300 transition mt-1"
          >
            <span className="shrink-0">
              <LogOut size={14} strokeWidth={1.75} />
            </span>
            <span>로그아웃</span>
          </button>
        </div>
      </div>
    </>,
    document.body
  )
}
