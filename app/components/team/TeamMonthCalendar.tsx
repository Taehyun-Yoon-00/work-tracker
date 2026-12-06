'use client'

import { useEffect, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { getMonthGrid } from '../../lib/dates'
import { isPublicHoliday } from '../../lib/holidays'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { FIELD_SKIN } from '../ui/field'

export interface CalendarEntry {
  id: string
  label: string
  colorClass: string
}

interface TeamMonthCalendarProps {
  month: Date
  onMonthChange: (date: Date) => void
  getEntriesForDate: (date: Date) => CalendarEntry[]
  selectedDate: Date | null
  onSelectDate: (date: Date) => void
  substituteHolidays: string[]
  /** 한 셀에 표시할 최대 막대 수. 넘치면 "+N건"으로 접는다. */
  maxVisible?: number
}

const WEEKDAY_LABELS = ['월', '화', '수', '목', '금', '토', '일']

/**
 * 팀/부서 일정 캘린더. 근무기록 페이지의 react-calendar(단순 날짜 선택용)와 달리,
 * 한 달치 팀원 현황을 Google 캘린더 스타일로 한눈에 훑어보는 게 목적이라 직접 그린다.
 * 날짜를 누르면 그 날의 전체 목록은 이 컴포넌트를 쓰는 화면이 모달(DayScheduleModal)로 보여준다.
 */
export default function TeamMonthCalendar({
  month,
  onMonthChange,
  getEntriesForDate,
  selectedDate,
  onSelectDate,
  substituteHolidays,
  maxVisible = 3,
}: TeamMonthCalendarProps) {
  const weeks = getMonthGrid(month)
  const days = weeks.flat()
  const monthNum = dayjs(month).month()
  const todayStr = dayjs().format('YYYY-MM-DD')
  const selectedStr = selectedDate ? dayjs(selectedDate).format('YYYY-MM-DD') : null
  const [pickerOpen, setPickerOpen] = useState(false)

  // 년/월 직접 선택: 한 달씩만 넘기면 예전 이력을 찾기 번거로워서, 상단 라벨을 누르면
  // 바로 연도/월을 골라 이동할 수 있게 한다. 근무기록 페이지(react-calendar)의 년/월 표시와
  // 화살표 디자인에 맞춰 평소에는 "‹ YYYY년 M월 ›"만 보이고, 라벨을 눌렀을 때만 선택
  // 드롭다운이 뜬다. 1년 단위로 넘기는 화살표는 두지 않는다.
  // 미래 휴가도 볼 수 있게 내년까지 두고, 화살표로 그 밖의 해로 넘어가도 지금 보는 해는 늘 목록에 넣는다
  const nowYear = dayjs().year()
  const viewYear = dayjs(month).year()
  const yearOptions: number[] = []
  for (let y = Math.max(nowYear + 1, viewYear); y >= Math.min(nowYear - 5, viewYear); y--) yearOptions.push(y)
  const isCurrentMonth = dayjs(month).isSame(dayjs(), 'month')

  // 연·월 선택 창: 열리면 첫 선택 상자로 포커스, Esc로 닫고 여는 버튼으로 포커스를 돌려준다
  const pickerTriggerRef = useRef<HTMLButtonElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)
  const closePicker = () => {
    setPickerOpen(false)
    pickerTriggerRef.current?.focus()
  }
  useEffect(() => {
    if (!pickerOpen) return
    pickerRef.current?.querySelector('select')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerOpen(false)
        pickerTriggerRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pickerOpen])
  const monthOptions = Array.from({ length: 12 }, (_, i) => i + 1)

  const handleYearChange = (year: number) => {
    onMonthChange(dayjs(month).year(year).toDate())
  }
  const handleMonthSelect = (m: number) => {
    onMonthChange(dayjs(month).month(m - 1).toDate())
  }

  const dateColorClass = (d: dayjs.Dayjs, inMonth: boolean) => {
    if (!inMonth) return 'text-gray-500 dark:text-zinc-400'
    const dateStr = d.format('YYYY-MM-DD')
    const isSubstitute = substituteHolidays.includes(dateStr)
    if (d.day() === 0 || isPublicHoliday(d.toDate()) || isSubstitute) return 'text-red-600 dark:text-red-400'
    if (d.day() === 6) return 'text-blue-600 dark:text-blue-400'
    return 'text-gray-700 dark:text-zinc-300'
  }

  return (
    <div>
      {/* 월 이동 + 년/월 선택 (근무기록 페이지 캘린더와 같은 화살표 + 라벨 구성) */}
      <div className="flex items-center justify-center gap-1 mb-2 px-0.5">
        <button
          onClick={() => onMonthChange(dayjs(month).subtract(1, 'month').toDate())}
          className="w-9 h-9 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-700"
          aria-label="이전 달"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="relative">
          <button
            ref={pickerTriggerRef}
            onClick={() => setPickerOpen((open) => !open)}
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
            className="px-2 py-1.5 rounded text-sm font-semibold dark:text-white hover:bg-gray-100 dark:hover:bg-zinc-700"
          >
            {dayjs(month).format('YYYY년 M월')}
          </button>
          {pickerOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setPickerOpen(false)} />
              <div ref={pickerRef} role="dialog" aria-label="연도와 월 선택" className="absolute z-20 top-full left-1/2 -translate-x-1/2 mt-1 flex gap-1.5 rounded-xl bg-white shadow-lg ring-1 ring-gray-200 dark:bg-zinc-800 dark:ring-zinc-700 animate-pop-in p-2">
                <select
                  value={dayjs(month).year()}
                  onChange={(e) => {
                    handleYearChange(Number(e.target.value))
                    closePicker()
                  }}
                  className={`min-h-10 min-w-[6.5rem] whitespace-nowrap px-2.5 py-1 text-base sm:text-sm ${FIELD_SKIN}`}
                  aria-label="연도 선택"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}년
                    </option>
                  ))}
                </select>
                <select
                  value={monthNum + 1}
                  onChange={(e) => {
                    handleMonthSelect(Number(e.target.value))
                    closePicker()
                  }}
                  className={`min-h-10 min-w-[4.5rem] whitespace-nowrap px-2.5 py-1 text-base sm:text-sm ${FIELD_SKIN}`}
                  aria-label="월 선택"
                >
                  {monthOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}월
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>
        <button
          onClick={() => onMonthChange(dayjs(month).add(1, 'month').toDate())}
          className="w-9 h-9 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-700"
          aria-label="다음 달"
        >
          <ChevronRight size={18} />
        </button>
        {/* 다른 달을 보고 있을 때만 이번 달로 돌아오는 버튼을 보인다(근무기록 달력과 같은 규칙) */}
        {!isCurrentMonth && (
          <button
            onClick={() => onMonthChange(new Date())}
            className="ml-1 inline-flex h-7 items-center rounded-md px-2 text-xs font-semibold text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800"
          >
            오늘
          </button>
        )}
      </div>

      {/* 요일 헤더 */}
      <div className="grid grid-cols-7 border-b border-gray-100 dark:border-zinc-700 pb-1.5 mb-1">
        {WEEKDAY_LABELS.map((label, i) => (
          <div
            key={label}
            // 토요일은 날짜 숫자와 같은 파랑(파랑은 토요일 전용, 보라는 행동·선택 전용)
            className={`text-center text-xs font-medium ${
              i === 6
                ? 'text-red-600 dark:text-red-400'
                : i === 5
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-gray-500 dark:text-zinc-400'
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      <div className="grid grid-cols-7 gap-px bg-gray-100 dark:bg-zinc-700 border border-gray-100 dark:border-zinc-700 rounded-md overflow-hidden">
        {days.map((d) => {
          const inMonth = d.month() === monthNum
          const dateStr = d.format('YYYY-MM-DD')
          const isToday = dateStr === todayStr
          const isSelected = dateStr === selectedStr
          const entries = inMonth ? getEntriesForDate(d.toDate()) : []
          const visible = entries.slice(0, maxVisible)
          const hiddenCount = entries.length - visible.length

          return (
            <button
              key={dateStr}
              onClick={() => onSelectDate(d.toDate())}
              // 칸 안의 막대 글자가 이어 붙어 읽히지 않게, 날짜와 일정 수를 이름으로 준다
              aria-label={`${d.format('M월 D일')}${entries.length > 0 ? `, 일정 ${entries.length}건` : ''}`}
              aria-current={isToday ? 'date' : undefined}
              aria-pressed={isSelected}
              className={`min-h-[84px] sm:min-h-[112px] flex flex-col items-stretch text-left p-0.5 sm:p-1 bg-white dark:bg-zinc-800 transition-colors ${
                inMonth ? 'hover:bg-gray-50 dark:hover:bg-zinc-700/50' : 'bg-gray-50/60 dark:bg-zinc-900/40'
              } ${isSelected ? 'ring-2 ring-inset ring-brand-400' : ''}`}
            >
              {/* 오늘은 근무기록 달력과 같은 노랑으로 표시한다(예전 보라 원 + 흰 글자는 대비 3.3:1이었다) */}
              <span
                aria-hidden="true"
                className={`text-xs mb-1 w-5 h-5 flex items-center justify-center rounded-full ${
                  isToday ? 'font-semibold' : dateColorClass(d, inMonth)
                }`}
                style={isToday ? { background: 'var(--wt-today-bg)', color: 'var(--wt-today-text)' } : undefined}
              >
                {d.date()}
              </span>
              <div className="flex flex-col gap-0.5 min-w-0">
                {visible.map((e) => (
                  <span
                    key={e.id}
                    // 모바일은 칸이 좁아 좌우 여백을 줄이고 말줄임표 대신 그냥 자른다. 종류는 "오전·오후·연차"처럼
                    // 짧은 글자로 이름 바로 뒤에 붙여(색만으로 구분하지 않게) 잘려도 앞부분에서 읽히게 한다.
                    className={`text-[11px] leading-[15px] rounded px-0.5 sm:px-1 overflow-hidden whitespace-nowrap text-clip sm:text-ellipsis ${e.colorClass}`}
                  >
                    {e.label}
                  </span>
                ))}
                {hiddenCount > 0 && (
                  <span className="text-[11px] leading-[15px] text-gray-500 dark:text-zinc-400 px-1">
                    +{hiddenCount}건
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>

      {/* 막대 색 범례 */}
      <ul className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 dark:text-zinc-400" aria-label="범례">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm bg-orange-50 ring-1 ring-inset ring-orange-200 dark:bg-orange-500/15 dark:ring-orange-500/40" />
          연차·특휴
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm bg-amber-50 ring-1 ring-inset ring-amber-300 dark:bg-amber-500/15 dark:ring-amber-500/40" />
          반차(오전·오후)
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm bg-blue-50 ring-1 ring-inset ring-blue-200 dark:bg-blue-500/15 dark:ring-blue-500/40" />
          원격근무
        </li>
      </ul>
    </div>
  )
}
