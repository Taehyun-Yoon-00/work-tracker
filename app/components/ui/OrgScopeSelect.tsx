'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Search, ChevronDown, Check, Building2 } from 'lucide-react'
import { FIELD_SKIN } from './field'

export interface OrgScopeOption {
  /** 'company' | 'division' | 'department' | 'team' 등 조회 단위 */
  level: string
  /** company 단위는 빈 문자열 */
  entityId: string
  /** 선택지에 보여줄 라벨. 상위 조직부터 이어붙인 경로 형태
   *  (예: "기술부문", "기술부문 > 제어기술부") — 별도 인디케이션 없이
   *  경로 자체가 "이 조직 전체"를 의미한다. */
  label: string
}

interface OrgScopeSelectProps {
  options: OrgScopeOption[]
  value: OrgScopeOption | null
  onChange: (option: OrgScopeOption) => void
  placeholder?: string
}

const optionKey = (o: { level: string; entityId: string }) => `${o.level}:${o.entityId}`

/**
 * 조직 단위(부문/부서/팀) 선택을 한 번의 조작으로 끝낼 수 있는 검색형 단일 콤보박스.
 * 레벨 선택 → 항목 선택으로 이어지는 2단계 셀렉트를 대체한다.
 * 옵션이 하나뿐이면(선택 권한 범위가 그 자체 하나뿐인 경우) 조작 불가능한 정적 표시로 보여준다.
 */
export default function OrgScopeSelect({
  options,
  value,
  onChange,
  placeholder = '조직 단위 선택',
}: OrgScopeSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // 키보드로 옮겨 다니는 중인 선택지 위치(↑↓). Enter로 고른다.
  const [activeIndex, setActiveIndex] = useState(0)
  const listId = useId()

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (open) {
      // 패널이 열리면 바로 검색어를 입력할 수 있도록 포커스
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const filtered = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options

  const selectable = options.length > 1

  const close = (focusTrigger = true) => {
    setOpen(false)
    setQuery('')
    setActiveIndex(0)
    if (focusTrigger) triggerRef.current?.focus()
  }
  const choose = (o: OrgScopeOption) => {
    onChange(o)
    close()
  }
  // 콤보박스 표준 키보드 동작: ↑↓로 옮기고 Enter로 고르고 Esc로 닫는다
  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const o = filtered[activeIndex]
      if (o) choose(o)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      close()
    }
  }

  if (!selectable) {
    // 선택지가 하나뿐이면 굳이 드롭다운을 열 필요가 없다 — 조작 없이 바로 보여준다.
    return (
      // 고를 것이 없으니 검색 아이콘 대신 조직 아이콘으로 "조회 범위"임만 보인다
      <div className="flex items-center gap-2 pl-8 pr-3 py-1.5 text-sm rounded-lg border border-transparent text-gray-700 dark:text-zinc-200 relative min-w-[160px]">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 dark:text-zinc-400" aria-hidden="true">
          <Building2 size={14} strokeWidth={1.75} />
        </span>
        <span className="sr-only">조회 범위: </span>
        {value?.label || placeholder}
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative min-w-[220px]">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) close()
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`조회 범위: ${value?.label || placeholder}`}
        className={`relative flex w-full min-h-10 items-center gap-2 pl-8 pr-3 py-2 text-sm text-left ${FIELD_SKIN}`}
      >
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 dark:text-zinc-400 pointer-events-none">
          <Search size={14} strokeWidth={1.75} />
        </span>
        <span className="flex-1 text-left truncate">{value?.label || placeholder}</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={`shrink-0 text-gray-500 dark:text-zinc-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-full min-w-[260px] bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg shadow-lg animate-pop-in overflow-hidden">
          <div className="relative border-b border-gray-100 dark:border-zinc-700">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 dark:text-zinc-400 pointer-events-none">
              <Search size={14} strokeWidth={1.75} />
            </span>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={onInputKeyDown}
              placeholder="조직 검색"
              role="combobox"
              aria-label="조직 검색"
              aria-expanded={true}
              aria-controls={listId}
              aria-activedescendant={filtered[activeIndex] ? `${listId}-${activeIndex}` : undefined}
              className="w-full pl-8 pr-3 py-2.5 text-base sm:text-sm bg-transparent dark:text-zinc-200 outline-none focus-visible:bg-gray-50 dark:focus-visible:bg-zinc-700/50"
            />
          </div>
          <ul id={listId} role="listbox" aria-label="조직" className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-xs text-gray-500 dark:text-zinc-400 text-center">
                검색 결과가 없어요.
              </li>
            ) : (
              filtered.map((o, i) => {
                const isSelected = value ? optionKey(value) === optionKey(o) : false
                return (
                  <li key={optionKey(o)} id={`${listId}-${i}`} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => choose(o)}
                      onMouseEnter={() => setActiveIndex(i)}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-gray-50 dark:hover:bg-zinc-700 ${
                        i === activeIndex ? 'bg-gray-50 dark:bg-zinc-700' : ''
                      } ${
                        isSelected
                          ? 'text-brand-700 dark:text-brand-300 font-medium'
                          : 'text-gray-700 dark:text-zinc-200'
                      }`}
                    >
                      <span className="flex-1 truncate">{o.label}</span>
                      {isSelected && <Check size={14} strokeWidth={2} className="shrink-0" />}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
