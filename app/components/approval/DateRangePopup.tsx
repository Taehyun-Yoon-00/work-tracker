'use client'

import { useId, useState } from 'react'
import { Calendar, DateObject } from 'react-multi-date-picker'
import { weekendClassName } from '@/app/lib/dates'
import { koCalendarProps } from '@/app/lib/koDatePicker'
import Button from '../ui/Button'
import { useDialogA11y } from '../ui/useDialogA11y'

interface DateRangePopupProps {
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  onApply: (startDate: string, endDate: string) => void
  onClose: () => void
}

/**
 * DateRangeFilter가 열릴 때만 불러오는 기간 선택 팝업.
 * react-multi-date-picker가 꽤 큰 라이브러리라, 필터 버튼만 보이는 평소에는 번들에 넣지 않고
 * 팝업을 열 때 따로 불러온다. 화면과 동작은 이전과 같다(열 때마다 현재 기간으로 초기화).
 */
export default function DateRangePopup({
  startDate,
  endDate,
  onApply,
  onClose,
}: DateRangePopupProps) {
  const [range, setRange] = useState<DateObject[]>([
    new DateObject(startDate),
    new DateObject(endDate),
  ])

  const dialogRef = useDialogA11y(true, onClose)
  const titleId = useId()

  const handleApply = () => {
    if (range.length === 2) {
      const [s, e] = range
      onApply(s.format('YYYY-MM-DD'), e.format('YYYY-MM-DD'))
    }
    onClose()
  }

  return (
    <div
      className="fixed inset-0 bg-gray-950/70 backdrop-blur-[6px] z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-white dark:bg-zinc-800 rounded-xl shadow-xl animate-dialog-in p-4 max-w-full overflow-x-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <p id={titleId} className="text-sm font-semibold mb-3 dark:text-white">
          기간 선택
        </p>
        <Calendar
          value={range}
          onChange={(dates: any) => setRange(dates)}
          {...koCalendarProps}
          range
          // 좁은 화면에서는 두 달 달력이 가로로 넘쳐 한 달만 보인다
          numberOfMonths={typeof window !== 'undefined' && window.innerWidth < 640 ? 1 : 2}
          shadow={false}
          weekStartDayIndex={1}
          mapDays={({ date }) => ({ className: weekendClassName(date.toDate()) })}
          className="!shadow-none"
        />
        <div className="flex gap-2 mt-4">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            취소
          </Button>
          <Button className="flex-1" onClick={handleApply} disabled={range.length < 2}>
            적용
          </Button>
        </div>
      </div>
    </div>
  )
}
