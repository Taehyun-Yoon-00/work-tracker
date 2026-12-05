'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { useCurrentProfile } from '../../hooks/useCurrentProfile'
import { useMyAffiliations } from '../../hooks/useMyAffiliations'
import {
  SIDEBAR_GROUPS,
  SIDEBAR_FOOTER_ITEMS,
  SidebarItem,
  hasSidebarPermission,
} from '../../lib/sidebarConfig'
import { LogOut, ChevronDown } from 'lucide-react'
import ThemeToggle from '../ThemeToggle'
import { runGuarded, useGuardedRouter } from '../../lib/navGuard'

function isActivePath(pathname: string, itemPath: string) {
  if (itemPath === '/') return pathname === '/'
  return pathname === itemPath || pathname.startsWith(itemPath + '/')
}

export default function Sidebar() {
  const router = useRouter()
  // 메뉴 이동·로그아웃은 저장하지 않은 입력이 있는 화면의 가드를 거친다
  const nav = useGuardedRouter()
  const pathname = usePathname()
  const { userId, name, email, isMaster, isTeamLeaderOrAbove, isOrgManager, isDashboardDelegate } =
    useCurrentProfile()
  const { items: affiliations } = useMyAffiliations()
  const [affiliationsOpen, setAffiliationsOpen] = useState(false)

  // 로그인 화면 등 비로그인 상태에서는 사이드바를 표시하지 않음
  if (!userId) return null

  // 저장하지 않은 입력이 있는 화면이면 확인창을 먼저 거친다
  const handleLogout = () =>
    runGuarded('/login', async () => {
      await supabase.auth.signOut({ scope: 'local' })
      router.push('/login')
    })

  const hasPermission = (item: SidebarItem) =>
    hasSidebarPermission(item, {
      isMaster,
      isTeamLeaderOrAbove,
      isOrgManager,
      isDashboardDelegate,
    })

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
                    onClick={() => nav.push(a.path)}
                    aria-current={active ? 'page' : undefined}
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
    // 소속이 정확히 1개면 /team을 거쳐 다시 이동할 필요 없이 그 소속으로 바로 간다.
    // (/team이 보내주는 곳과 같은 목적지다. 소속이 없거나 아직 불러오는 중이면 기존처럼 /team으로 간다.)
    const target = item.path === '/team' && affiliations.length === 1 ? affiliations[0].path : item.path
    return (
      <button
        key={item.path}
        onClick={() => nav.push(target)}
        aria-current={active ? 'page' : undefined}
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

  return (
    <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-64 border-r border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 flex-col z-30">
      {/* 로고 */}
      <div className="h-20 flex items-center px-4 border-b border-gray-100 dark:border-zinc-700 shrink-0">
        <img src="/logo/toray-logo.png" alt="TORAY" className="h-5 w-auto dark:brightness-0 dark:invert" />
        <span className="ml-2 text-sm font-semibold text-gray-700 dark:text-zinc-300">근무관리</span>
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

      {/* 하단: 프로필 + 마이페이지/관리자 + 로그아웃 */}
      <div className="border-t border-gray-100 dark:border-zinc-700 px-3 py-3 shrink-0">
        <div className="flex items-center gap-2 px-3 py-2 mb-1">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-gray-700 dark:text-zinc-200 truncate">
              {name || email}
            </p>
          </div>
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
    </aside>
  )
}
