'use client'

import { visibleSettlementTypes, type SettlementTypeKey } from '../../lib/settlement/types'

interface Props {
  value: SettlementTypeKey
  onChange: (value: SettlementTypeKey) => void
  /** 총괄 관리자/마스터인지 — 관리 탭을 보여줄지 결정한다 */
  isAdmin: boolean
}

/** 출장 정산 탭 (국내 / 해외 / 관리). 비활성 탭은 눌러도 반응하지 않고, 관리 탭은 관리자에게만 보인다. */
export default function SettlementTabs({ value, onChange, isAdmin }: Props) {
  const types = visibleSettlementTypes(isAdmin)
  const enabled = types.filter((t) => t.enabled)
  // 탭 목록 표준 키보드 동작: 선택된 탭만 Tab으로 들어오고, 좌우 화살표·Home·End로 옮긴다
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = enabled.findIndex((t) => t.key === value)
    let next = -1
    if (e.key === 'ArrowRight') next = (i + 1) % enabled.length
    else if (e.key === 'ArrowLeft') next = (i - 1 + enabled.length) % enabled.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = enabled.length - 1
    if (next < 0) return
    e.preventDefault()
    const list = e.currentTarget
    const key = enabled[next].key
    onChange(key)
    requestAnimationFrame(() => (list.querySelector(`[data-tab="${key}"]`) as HTMLElement | null)?.focus())
  }
  return (
    <div
      role="tablist"
      aria-label="출장 정산 유형"
      onKeyDown={onKeyDown}
      className="flex border-b border-gray-200 dark:border-zinc-700 mb-4"
    >
      {types.map((t) => {
        const active = value === t.key
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            data-tab={t.key}
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            aria-disabled={!t.enabled}
            disabled={!t.enabled}
            onClick={() => t.enabled && onChange(t.key)}
            className={`flex-1 sm:flex-none sm:px-6 py-2.5 text-sm font-medium border-b-2 -mb-px transition ${
              !t.enabled
                ? 'border-transparent text-gray-500 dark:text-zinc-400 cursor-not-allowed'
                : active
                  ? 'border-brand-500 text-brand-600 dark:text-brand-400 font-semibold'
                  : 'border-transparent text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'
            }`}
          >
            {t.label}
            {!t.enabled && (
              <span className="ml-1.5 text-xs font-normal align-middle">준비 중</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
