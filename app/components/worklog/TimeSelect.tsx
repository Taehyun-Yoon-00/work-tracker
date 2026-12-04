import { FIELD_CLASS } from '../ui/field'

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
  const selectClass = `${FIELD_CLASS} flex-1 min-w-0 px-2 tabular-nums ${
    invalid ? '!border-red-600 dark:!border-red-400' : ''
  }`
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
        onChange={(e) => onChange(`${e.target.value}:${minute || '00'}`)}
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
        value={minute}
        onChange={(e) => onChange(`${hour || '00'}:${e.target.value}`)}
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
