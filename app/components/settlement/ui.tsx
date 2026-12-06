import { useId, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../ui/field'

// 출장 정산 입력 UI에서 공통으로 쓰는 작은 조각들.

export const INPUT_CLS = `w-full ${FIELD_CLASS}`

// 입력칸 레이블은 다른 화면과 같은 크기·색(14px·500·gray-700)을 쓴다
export const LABEL_CLS = `block mb-1.5 ${FIELD_LABEL_CLASS}`

export const fmt = (n: number) => n.toLocaleString('ko-KR')

/** 입력창 문자열 → 숫자. 비어 있거나 음수/숫자가 아니면 null. */
export function toNum(v: string): number | null {
  if (v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** 토글형 칩(교통수단, 장소 선택 등). 근무기록의 미니 버튼처럼 켜지면 옅은 보라 바탕 + 체크로 표시한다. */
export function Chip({
  selected = false,
  onClick,
  children,
  title,
}: {
  selected?: boolean
  onClick: () => void
  children: ReactNode
  title?: string
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex min-h-8 items-center gap-1 px-2.5 py-1.5 rounded-lg ring-1 ring-inset text-sm font-medium transition duration-100 ease-linear active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
        selected
          ? 'bg-brand-50 text-brand-700 ring-brand-300 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/50'
          : 'bg-white text-gray-700 ring-gray-300 hover:bg-gray-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800'
      }`}
    >
      {selected && <Check size={14} strokeWidth={2.5} aria-hidden="true" className="shrink-0" />}
      {children}
    </button>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  placeholder,
}: {
  label: string
  value: number | null
  onChange: (v: number | null) => void
  suffix?: string
  placeholder?: string
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={LABEL_CLS}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          value={value ?? ''}
          placeholder={placeholder}
          onChange={(e) => onChange(toNum(e.target.value))}
          className={`${INPUT_CLS} ${suffix ? 'pr-8' : ''}`}
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 dark:text-zinc-400 pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </div>
  )
}

/** 시트 번호 + 이름 소제목 (예: ① 출장여비) */
export function SheetTitle({ no, name, hint }: { no: string; name: string; hint?: string }) {
  return (
    <div className="flex items-baseline gap-1.5 mb-2">
      <span className="text-sm font-semibold text-gray-700 dark:text-zinc-200">
        {no ? `${no} ${name}` : name}
      </span>
      {hint && <span className="text-xs text-gray-500 dark:text-zinc-400">{hint}</span>}
    </div>
  )
}
