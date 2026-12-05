import { useState } from 'react'
import { FIELD_SKIN } from '../ui/field'

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
// 근무시간은 15분 단위로 기록한다
const MINUTES = ['00', '15', '30', '45']

interface TimeSelectProps {
  /** "HH:mm" 또는 빈 문자열 */
  value: string
  onChange: (value: string) => void
  /** 스크린리더용 이름. "출근" → "출근 시", "출근 분" */
  label: string
  disabled?: boolean
  /** 시 select의 id. 저장이 막혔을 때 이 칸으로 포커스를 옮긴다. */
  id?: string
  /** 저장 검증에서 막힌 칸이면 true (빨간 테두리 + aria-invalid) */
  invalid?: boolean
  /** 오류 문구 요소의 id */
  describedBy?: string
}

/** 시·분 select 한 쌍. 출근·퇴근 입력에서 같은 모양으로 쓴다. */
export default function TimeSelect({
  value,
  onChange,
  label,
  disabled,
  id,
  invalid,
  describedBy,
}: TimeSelectProps) {
  const [hour = '', minute = ''] = value ? value.split(':') : []
  // 시를 고르기 전에 분부터 고르면, 시를 "00"으로 채워 확정하지 않고 분만 기억해 둔다.
  // (예전에는 00:30으로 확정돼 "퇴근이 출근보다 빨라요" 경고가 바로 떴다)
  const [pendingMinute, setPendingMinute] = useState('')
  const selectClass = `min-h-10 flex-1 min-w-0 px-2 py-2 text-base sm:text-sm tabular-nums ${FIELD_SKIN}`
  const errorProps = {
    'aria-invalid': invalid || undefined,
    'aria-describedby': invalid ? describedBy : undefined,
  }

  return (
    <div className="flex items-center gap-1 mt-1.5">
      <select
        id={id}
        aria-label={`${label} 시`}
        {...errorProps}
        value={hour}
        onChange={(e) => {
          const h = e.target.value
          if (!h) {
            onChange('')
            return
          }
          onChange(`${h}:${minute || pendingMinute || '00'}`)
          setPendingMinute('')
        }}
        disabled={disabled}
        className={selectClass}
      >
        <option value="">시</option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span className="text-gray-500 dark:text-zinc-400" aria-hidden="true">
        :
      </span>
      <select
        aria-label={`${label} 분`}
        {...errorProps}
        value={hour ? minute : pendingMinute}
        onChange={(e) => {
          if (hour) onChange(`${hour}:${e.target.value}`)
          else setPendingMinute(e.target.value)
        }}
        disabled={disabled}
        className={selectClass}
      >
        <option value="">분</option>
        {MINUTES.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </div>
  )
}
