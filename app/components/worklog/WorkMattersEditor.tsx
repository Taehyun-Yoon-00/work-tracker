'use client'

import { useState } from 'react'
import { X, Check, AlertCircle } from 'lucide-react'
import {
  MatterFields,
  getMatterPresets,
  getFieldSuggestions,
  removeMatterPreset,
  removeFieldSuggestion,
} from '../../lib/matterHistory'
// 카테고리 정의는 DB CHECK 제약과 짝을 이루므로 lib/types.ts가 원본이다.
import { ALL_CATEGORIES } from '../../lib/types'
import { FIELD_CLASS, FIELD_LABEL_CLASS, FIELD_SKIN } from '../ui/field'
import Button from '../ui/Button'
import { formatHours } from '../../lib/workTime'
import type { WorkCategory } from '../../lib/types'

export type { WorkCategory }

export type MatterEntry = {
  key: string
  category: WorkCategory
  hours: string
  matter: MatterFields
}

export function emptyMatterEntry(defaultCategory: WorkCategory = '수주', hours = ''): MatterEntry {
  return {
    key: Math.random().toString(36).slice(2),
    category: defaultCategory,
    hours,
    matter: { place: '', division: '', content: '', costCode: '' },
  }
}

// 업무 장소·작업 내용은 둘 중 하나가 필수라 늘 보이고, 작업 구분·코스트코드는 선택이라 처음엔 접어 둔다.
const REQUIRED_FIELDS: { key: keyof MatterFields; label: string; placeholder: string }[] = [
  { key: 'place', label: '업무 장소', placeholder: '예: 사내, 고객사' },
  { key: 'content', label: '작업 내용 / 기종명', placeholder: '예: 관련장치 없음' },
]
const OPTIONAL_FIELDS: { key: keyof MatterFields; label: string; placeholder: string }[] = [
  { key: 'division', label: '작업 구분 (선택)', placeholder: '예: CS, 설치' },
  { key: 'costCode', label: '코스트코드 (선택)', placeholder: '예: ADT1002100' },
]

interface Props {
  entries: MatterEntry[]
  onChange: (entries: MatterEntry[]) => void
  totalHours: number
  disabled?: boolean
  /** 저장을 시도했는데 막힌 뒤부터 true. 빠진 칸을 입력칸 옆에 표시한다. */
  showErrors?: boolean
}

/** 저장이 막혔을 때 페이지가 포커스를 옮길 칸의 id. key는 무작위라 서버·클라이언트 렌더가
 *  달라지므로(hydration 불일치) 순서로 만든다. */
export const matterHoursId = (idx: number) => `matter-${idx}-hours`
export const matterPlaceId = (idx: number) => `matter-${idx}-place`
const SUM_ID = 'matters-sum'
const SUM_HINT_ID = 'matters-sum-hint'

/** 저장 전 안건 검증. 페이지의 저장 검증과 입력칸 표시가 같은 기준을 쓴다. */
export function matterHoursMissing(entry: MatterEntry) {
  return !entry.hours || parseFloat(entry.hours) <= 0
}
export function billingDetailMissing(entry: MatterEntry) {
  return entry.category === '청구안건' && !entry.matter.content && !entry.matter.place
}

export default function WorkMattersEditor({
  entries,
  onChange,
  totalHours,
  disabled,
  showErrors = false,
}: Props) {
  const [presets, setPresets] = useState(() => getMatterPresets())
  // 선택 칸(작업 구분·코스트코드)을 펼친 안건. 값이 이미 있으면 펼침 여부와 상관없이 보인다.
  const [optionalOpen, setOptionalOpen] = useState<Set<string>>(() => new Set())
  const [suggestionTick, setSuggestionTick] = useState(0)

  const handleDeletePreset = (p: MatterFields) => {
    removeMatterPreset(p)
    setPresets(getMatterPresets())
  }

  const handleDeleteFieldSuggestion = (field: keyof MatterFields, value: string) => {
    removeFieldSuggestion(field, value)
    setSuggestionTick((t) => t + 1)
  }

  const updateEntry = (key: string, patch: Partial<MatterEntry>) => {
    onChange(entries.map((e) => (e.key === key ? { ...e, ...patch } : e)))
  }

  const removeEntry = (key: string) => {
    onChange(entries.filter((e) => e.key !== key))
  }

  const addEntry = () => {
    const usedHours = entries.reduce((acc, e) => acc + (parseFloat(e.hours) || 0), 0)
    const remaining = Math.max(0, Math.round((totalHours - usedHours) * 100) / 100)
    onChange([...entries, emptyMatterEntry('수주', remaining > 0 ? String(remaining) : '')])
  }

  const sumHours = entries.reduce((acc, e) => acc + (parseFloat(e.hours) || 0), 0)
  const diff = Math.round((totalHours - sumHours) * 100) / 100
  const matches = Math.abs(diff) < 0.01
  // 저장이 합계 불일치로 막힌 뒤에는 시간 칸이 합계 줄을 설명으로 읽게 한다
  const sumError = showErrors && totalHours > 0 && !matches

  return (
    <div>
      <span className={FIELD_LABEL_CLASS}>안건별 공수</span>

      {/* 안건마다 테두리 상자를 두면 입력 카드 안에 카드가 겹친다. 행으로 나열하고,
          청구안건의 추가 입력만 옅은 바탕으로 묶는다. */}
      <div className="space-y-2 mt-1.5">
        {entries.map((entry, idx) => {
          const hoursError = showErrors && matterHoursMissing(entry)
          const billingError = showErrors && billingDetailMissing(entry)
          const describedBy = [
            hoursError ? `${entry.key}-hours-error` : null,
            sumError ? SUM_ID : null,
            sumError ? SUM_HINT_ID : null,
          ]
            .filter(Boolean)
            .join(' ')
          return (
          <div key={entry.key}>
            <div className="flex items-center gap-2">
              <select
                value={entry.category}
                disabled={disabled}
                onChange={(e) => {
                  const category = e.target.value as WorkCategory
                  updateEntry(entry.key, { category })
                  // 청구 안건으로 바꾸면 아래에 필수 입력이 펼쳐진다. 모바일에서는 저장 바에 가려 모르고 지나치기 쉬워 보이게 옮긴다.
                  if (category === '청구안건') {
                    requestAnimationFrame(() => {
                      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                      document
                        .getElementById(matterPlaceId(idx))
                        ?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
                    })
                  }
                }}
                aria-label={`안건 ${idx + 1} 구분`}
                className={`min-h-10 flex-1 min-w-0 px-2 py-2 text-base sm:text-sm ${FIELD_SKIN}`}
              >
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === '청구안건' ? '청구 안건' : c}
                  </option>
                ))}
              </select>
              <input
                id={matterHoursId(idx)}
                type="number"
                step="0.25"
                min="0"
                value={entry.hours}
                disabled={disabled}
                onChange={(e) => updateEntry(entry.key, { hours: e.target.value })}
                placeholder="시간"
                aria-label={`안건 ${idx + 1} 시간`}
                aria-invalid={hoursError || sumError || undefined}
                aria-describedby={describedBy || undefined}
                className={`min-h-10 w-24 px-2 py-2 text-base sm:text-sm text-right tabular-nums ${FIELD_SKIN}`}
              />
              {entries.length > 1 && !disabled && (
                <button
                  type="button"
                  onClick={() => removeEntry(entry.key)}
                  className="shrink-0 -mr-2 w-10 h-10 flex items-center justify-center rounded-lg text-gray-500 dark:text-zinc-400 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-zinc-700"
                  aria-label="안건 삭제"
                >
                  <X size={14} strokeWidth={1.75} />
                </button>
              )}
            </div>
            {hoursError && (
              <p id={`${entry.key}-hours-error`} className="mt-1 text-right text-sm text-red-600 dark:text-red-400">
                시간을 입력해 주세요.
              </p>
            )}

            {entry.category === '청구안건' && (
              <div className="mt-2 rounded-lg bg-gray-50 dark:bg-zinc-900/40 p-3">
                {presets.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs text-gray-600 dark:text-zinc-400 mb-1.5">
                      최근 사용한 안건
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {presets.map((p, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full text-xs bg-white text-gray-700 ring-1 ring-gray-200 dark:bg-zinc-700 dark:text-zinc-200 dark:ring-zinc-600"
                        >
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => updateEntry(entry.key, { matter: p })}
                            className="hover:underline disabled:opacity-50"
                          >
                            {p.content || p.place || '안건'} · {p.costCode || '코드없음'}
                          </button>
                          {!disabled && (
                            <button
                              type="button"
                              onClick={() => handleDeletePreset(p)}
                              aria-label="최근 사용 안건 삭제"
                              className="w-6 h-6 -my-1 flex items-center justify-center rounded-full text-gray-500 dark:text-zinc-400 hover:text-red-600 hover:bg-gray-200 dark:hover:bg-zinc-600"
                            >
                              <X size={9} strokeWidth={2} />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {/* 필수 규칙은 한 줄로 늘 보여 주고, 막혔을 때 오류 문구를 따로 덧붙인다(무엇이 선택인지 사라지지 않게) */}
                <p className="mb-2.5 text-xs break-keep text-gray-600 dark:text-zinc-400">
                  장소나 작업 내용 중 하나는 필수예요 · 리포트 화면에서 내려받는 청구 안건 엑셀(서포트리스트)에 그대로 들어가요
                </p>
                {billingError && (
                  <p role="alert" className="mb-2.5 text-sm text-red-600 dark:text-red-400">
                    업무 장소나 작업 내용 중 하나는 입력해 주세요.
                  </p>
                )}
                {(() => {
                  const showOptional =
                    optionalOpen.has(entry.key) || OPTIONAL_FIELDS.some((f) => entry.matter[f.key])
                  const renderField = ({ key: fk, label, placeholder }: (typeof REQUIRED_FIELDS)[number]) => (
                    <MatterField
                      key={fk}
                      id={fk === 'place' ? matterPlaceId(idx) : undefined}
                      label={label}
                      placeholder={placeholder}
                      value={entry.matter[fk]}
                      disabled={disabled}
                      suggestions={getFieldSuggestions(fk)}
                      onChange={(v) => updateEntry(entry.key, { matter: { ...entry.matter, [fk]: v } })}
                      onDeleteSuggestion={(v) => handleDeleteFieldSuggestion(fk, v)}
                    />
                  )
                  return (
                    <>
                      {REQUIRED_FIELDS.map(renderField)}
                      {showOptional
                        ? OPTIONAL_FIELDS.map(renderField)
                        : !disabled && (
                            <button
                              type="button"
                              onClick={() => setOptionalOpen((prev) => new Set(prev).add(entry.key))}
                              className="text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-2 dark:text-zinc-400 dark:hover:text-zinc-200"
                            >
                              + 작업 구분·코스트코드 입력
                            </button>
                          )}
                    </>
                  )
                })()}
              </div>
            )}
          </div>
          )
        })}
      </div>

      {!disabled && (
        <Button type="button" variant="tint" fullWidth onClick={addEntry} className="mt-2">
          + 안건 추가
        </Button>
      )}

      {/* 공수 합계가 총 근무시간과 맞아야 저장할 수 있다. 저장 전에 가장 많이 막히는 지점이라
          색만이 아니라 아이콘과 문구로 맞음·부족·초과를 알려 준다. */}
      <p
        id={SUM_ID}
        aria-live="polite"
        className={`mt-2 flex items-center justify-end gap-1.5 text-sm break-keep tabular-nums ${
          totalHours <= 0
            ? 'text-gray-600 dark:text-zinc-400'
            : matches
              ? 'text-green-700 dark:text-green-400'
              : // 저장을 누르기 전에는 주의(주황), 저장이 막힌 뒤에는 오류(빨강) — 시간 칸 경고와 같은 단계
                showErrors
                ? 'text-red-600 dark:text-red-400'
                : 'text-orange-700 dark:text-orange-300'
        }`}
      >
        {totalHours > 0 &&
          (matches ? (
            <Check size={14} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <AlertCircle size={14} strokeWidth={2.5} aria-hidden="true" />
          ))}
        <span>
          {/* 출퇴근·휴게시간이 비었거나 올바르지 않으면 총 근무를 계산할 수 없어 비교하지 않는다 */}
          {totalHours <= 0
            ? `공수 합계 ${formatHours(sumHours)} · 출퇴근·휴게시간을 입력하면 총 근무와 비교해요`
            : `공수 합계 ${formatHours(sumHours)} / 총 근무 ${formatHours(totalHours)}`}
          {totalHours > 0 &&
            !matches &&
            (diff > 0 ? ` · ${formatHours(diff)} 부족` : ` · ${formatHours(Math.abs(diff))} 초과`)}
        </span>
      </p>
      {/* 저장이 합계 불일치로 막힌 뒤에만, 무엇을 고치면 되는지 알려 준다 */}
      {sumError && (
        <p id={SUM_HINT_ID} className="mt-1 text-right text-sm break-keep text-red-600 dark:text-red-400">
          {diff > 0
            ? `안건 시간을 ${formatHours(diff)} 늘리거나, 안건을 추가해 주세요.`
            : `안건 시간을 ${formatHours(Math.abs(diff))} 줄이거나, 출퇴근 시간을 확인해 주세요.`}
        </p>
      )}
    </div>
  )
}

function MatterField({
  id,
  label,
  placeholder,
  value,
  disabled,
  suggestions,
  onChange,
  onDeleteSuggestion,
}: {
  id?: string
  label: string
  placeholder: string
  value: string
  disabled?: boolean
  suggestions: string[]
  onChange: (v: string) => void
  onDeleteSuggestion: (v: string) => void
}) {
  return (
    <div className="mb-2.5">
      <label className="block">
        <span className="text-xs text-gray-600 dark:text-zinc-400">{label}</span>
        <input
          id={id}
          type="text"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className={`${FIELD_CLASS} mt-1 w-full`}
        />
      </label>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {suggestions.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full text-xs bg-white text-gray-600 ring-1 ring-gray-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(s)}
                className="hover:underline disabled:opacity-50"
              >
                {s}
              </button>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onDeleteSuggestion(s)}
                  aria-label="이력 삭제"
                  className="w-6 h-6 -my-1 flex items-center justify-center rounded-full text-gray-500 dark:text-zinc-400 hover:text-red-600 hover:bg-gray-200 dark:hover:bg-zinc-600"
                >
                  <X size={10} strokeWidth={2} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
