'use client'

import { useRef, useState } from 'react'
import { X, Check, AlertCircle } from 'lucide-react'
import {
  MatterFields,
  getMatterPresets,
  getFieldSuggestions,
  removeMatterPreset,
  removeFieldSuggestion,
  snapshotMatterHistory,
  restoreMatterHistory,
  type MatterHistorySnapshot,
} from '../../lib/matterHistory'
// 카테고리 정의는 DB CHECK 제약과 짝을 이루므로 lib/types.ts가 원본이다.
import { ALL_CATEGORIES } from '../../lib/types'
import { categoryLabel } from '../../lib/labels'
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
  { key: 'place', label: '업무 장소 (둘 중 하나)', placeholder: '예: 사내, 고객사' },
  { key: 'content', label: '작업 내용 / 기종명 (둘 중 하나)', placeholder: '예: 관련장치 없음' },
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

  // 최근 사용 안건·입력 이력은 X 한 번에 지워진다. 잘못 누른 경우를 위해 잠깐 되돌리기를 보여 준다.
  const [lastRemoved, setLastRemoved] = useState<{ label: string; snapshot: MatterHistorySnapshot } | null>(null)
  const removedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rememberRemoval = (label: string) => {
    const snapshot = snapshotMatterHistory()
    if (removedTimer.current) clearTimeout(removedTimer.current)
    removedTimer.current = setTimeout(() => setLastRemoved(null), 8000)
    return () => setLastRemoved({ label, snapshot })
  }
  const undoRemoval = () => {
    if (!lastRemoved) return
    restoreMatterHistory(lastRemoved.snapshot)
    setPresets(getMatterPresets())
    setSuggestionTick((t) => t + 1)
    setLastRemoved(null)
  }

  const handleDeletePreset = (p: MatterFields) => {
    const done = rememberRemoval(p.content || p.place || '안건')
    removeMatterPreset(p)
    setPresets(getMatterPresets())
    done()
  }

  const handleDeleteFieldSuggestion = (field: keyof MatterFields, value: string) => {
    const done = rememberRemoval(value)
    removeFieldSuggestion(field, value)
    setSuggestionTick((t) => t + 1)
    done()
  }

  const updateEntry = (key: string, patch: Partial<MatterEntry>) => {
    onChange(entries.map((e) => (e.key === key ? { ...e, ...patch } : e)))
  }

  const removeEntry = (key: string) => {
    const first = entries[0]
    const removed = entries.find((e) => e.key === key)
    // 시간을 나눠 받은 안건을 지우면, 나눌 때 안건 1에서 덜어 냈던 시간을 되돌려 준다(나누기와 대칭)
    const giveBack = splitKeys.has(key) && first && first.key !== key ? parseFloat(removed?.hours ?? '') || 0 : 0
    setSplitKeys((prev) => {
      const next = new Set(prev)
      next.delete(key)
      return next
    })
    onChange(
      entries
        .filter((e) => e.key !== key)
        .map((e) =>
          giveBack > 0 && e.key === first.key
            ? { ...e, hours: String(Math.round(((parseFloat(e.hours) || 0) + giveBack) * 100) / 100) }
            : e
        )
    )
  }

  // 합계가 이미 맞는 상태에서 안건을 추가하면(시간을 나누려는 경우), 새 안건에 넣은 시간만큼 첫 안건에서 덜어 낸다.
  // 사용자가 8시간을 직접 나눠 계산하지 않게 한다. 덜어 내는 대상이 된 안건 key를 기억한다.
  const [splitKeys, setSplitKeys] = useState<Set<string>>(() => new Set())
  const addEntry = () => {
    const usedHours = entries.reduce((acc, e) => acc + (parseFloat(e.hours) || 0), 0)
    const remaining = Math.max(0, Math.round((totalHours - usedHours) * 100) / 100)
    const entry = emptyMatterEntry('수주', remaining > 0 ? String(remaining) : '')
    onChange([...entries, entry])
    if (remaining === 0 && totalHours > 0) {
      setSplitKeys((prev) => new Set(prev).add(entry.key))
      // 남은 시간이 없으니 바로 시간을 나눠 넣을 수 있게 새 안건의 시간 칸으로 옮긴다
      const newIdx = entries.length
      requestAnimationFrame(() => document.getElementById(matterHoursId(newIdx))?.focus())
    }
  }
  const updateHours = (key: string, value: string) => {
    const first = entries[0]
    if (!splitKeys.has(key) || !first || first.key === key) {
      updateEntry(key, { hours: value })
      return
    }
    const target = entries.find((e) => e.key === key)
    const delta = (parseFloat(value) || 0) - (parseFloat(target?.hours ?? '') || 0)
    const firstHours = Math.max(0, Math.round(((parseFloat(first.hours) || 0) - delta) * 100) / 100)
    onChange(
      entries.map((e) =>
        e.key === key ? { ...e, hours: value } : e.key === first.key ? { ...e, hours: String(firstHours) } : e
      )
    )
  }

  const sumHours = entries.reduce((acc, e) => acc + (parseFloat(e.hours) || 0), 0)
  const diff = Math.round((totalHours - sumHours) * 100) / 100
  const matches = Math.abs(diff) < 0.01
  // 합계가 맞아도 시간이 빈 안건이 있으면 저장이 막힌다. 그때는 "맞음"으로 확정하지 않고 빈 칸을 알려 준다.
  const emptyHoursIdx = entries.findIndex(matterHoursMissing)
  const complete = matches && emptyHoursIdx < 0
  // 합계는 맞고 빈 시간 칸만 남은 상태(안건을 막 추가한 직후가 대표적). 아직 입력 중이라 경고색 대신 중립 안내로 두고,
  // 저장이 막힌 뒤에만 오류색으로 올린다.
  const hoursPending = totalHours > 0 && matches && emptyHoursIdx >= 0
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
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>
              {/* 바로 위 휴게시간은 분 단위라 헷갈리지 않게, 값을 넣은 뒤에도 단위가 남도록 칸 안에 "시간"을 붙인다 */}
              <span className="relative shrink-0">
              <input
                id={matterHoursId(idx)}
                type="number"
                step="0.25"
                min="0"
                value={entry.hours}
                disabled={disabled}
                onChange={(e) => updateHours(entry.key, e.target.value)}
                aria-label={`안건 ${idx + 1} 시간`}
                aria-invalid={hoursError || sumError || undefined}
                aria-describedby={describedBy || undefined}
                className={`min-h-10 w-24 pl-2 pr-9 py-2 text-base sm:text-sm text-right tabular-nums ${FIELD_SKIN}`}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-zinc-400"
              >
                시간
              </span>
              </span>
              {entries.length > 1 && !disabled && (
                <button
                  type="button"
                  onClick={() => removeEntry(entry.key)}
                  className="shrink-0 -mr-2 w-10 h-10 flex items-center justify-center rounded-lg text-gray-500 dark:text-zinc-400 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-zinc-700"
                  aria-label={`안건 ${idx + 1}(${categoryLabel(entry.category)}) 삭제`}
                >
                  <X size={14} strokeWidth={1.75} />
                </button>
              )}
            </div>
            {splitKeys.has(entry.key) && idx > 0 && !disabled && (
              <p className="mt-1 text-right text-xs text-gray-600 dark:text-zinc-400">
                여기에 넣은 시간만큼 안건 1에서 덜어 내요.
              </p>
            )}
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
                          className="inline-flex items-center gap-2 pl-2.5 pr-1 py-1 rounded-full text-xs bg-white text-gray-700 ring-1 ring-gray-200 dark:bg-zinc-700 dark:text-zinc-200 dark:ring-zinc-600"
                        >
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => updateEntry(entry.key, { matter: p })}
                            // 같은 내용이라도 장소가 다르면 다른 안건이라, 장소·내용·코드를 있는 것만 이어 보인다
                            title={[p.place, p.division, p.content, p.costCode].filter(Boolean).join(' · ')}
                            className="max-w-[16rem] truncate hover:underline disabled:opacity-50"
                          >
                            {[p.place, p.content, p.costCode].filter(Boolean).join(' · ') || '안건'}
                          </button>
                          {!disabled && (
                            <button
                              type="button"
                              onClick={() => handleDeletePreset(p)}
                              aria-label={`최근 사용 안건 "${p.content || p.place || '안건'}" 삭제`}
                              className="w-6 h-6 -my-1 flex items-center justify-center rounded-full text-gray-500 dark:text-zinc-400 hover:text-red-600 hover:bg-gray-200 dark:hover:bg-zinc-600"
                            >
                              <X size={12} strokeWidth={2} aria-hidden="true" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {/* 필수 규칙은 두 칸 레이블의 "(둘 중 하나)" 한 곳에서만 말하고, 여기는 용도만 적는다.
                    저장이 막힌 뒤에만 오류 문구를 덧붙인다(같은 규칙을 세 번 말하지 않게). 용어 "서포트리스트"는 리포트 화면의 버튼 이름이다. */}
                <p className="mb-2.5 text-xs break-keep text-gray-600 dark:text-zinc-400">
                  입력한 내용은 리포트 화면의 청구 안건 엑셀(서포트리스트)에 그대로 들어가요.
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
                              // 글자는 작아도 누르는 영역은 위아래로 넓혀 44px로 만든다
                              className="relative py-1 text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-2 before:absolute before:-inset-y-2.5 before:-inset-x-1 dark:text-zinc-400 dark:hover:text-zinc-200"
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

      {lastRemoved && (
        <p role="status" className="mt-2 flex items-center gap-2 text-sm text-gray-700 dark:text-zinc-300">
          <span className="min-w-0 break-keep">&ldquo;{lastRemoved.label}&rdquo; 항목을 지웠어요.</span>
          <button
            type="button"
            onClick={undoRemoval}
            className="shrink-0 inline-flex min-h-6 items-center font-semibold text-brand-700 underline underline-offset-2 dark:text-brand-300"
          >
            되돌리기
          </button>
        </p>
      )}

      {/* 안건은 보통 1개라, 추가 버튼은 출퇴근 입력보다 눈에 띄지 않게 왼쪽 정렬 텍스트 버튼으로 둔다 */}
      {!disabled && (
        <Button type="button" variant="ghost" size="sm" onClick={addEntry} className="mt-2 -ml-3">
          + 안건 추가
        </Button>
      )}

      {/* 공수 합계가 총 근무시간과 맞아야 저장할 수 있다. 저장 전에 가장 많이 막히는 지점이라
          색만이 아니라 아이콘과 문구로 맞음·부족·초과를 알려 준다. */}
      {/* 화면 낭독기에는 맞음·부족·초과가 바뀔 때만 알린다. 합계 줄 자체를 live로 두면 한 글자 칠 때마다 읽혀 시끄럽다. */}
      <p className="sr-only" aria-live="polite">
        {totalHours <= 0
          ? ''
          : complete
            ? '공수 합계가 총 근무와 맞아요.'
            : matches
              ? `안건 ${emptyHoursIdx + 1}의 시간을 넣어 주세요.`
            : diff > 0
              ? '공수 합계가 총 근무보다 부족해요.'
              : '공수 합계가 총 근무보다 많아요.'}
      </p>
      <p
        id={SUM_ID}
        className={`mt-2 flex items-center justify-end gap-1.5 text-sm break-keep tabular-nums ${
          totalHours <= 0 || (hoursPending && !showErrors)
            ? 'text-gray-600 dark:text-zinc-400'
            : complete
              ? 'text-green-700 dark:text-green-400'
              : // 저장을 누르기 전에는 주의(주황), 저장이 막힌 뒤에는 오류(빨강) — 시간 칸 경고와 같은 단계
                showErrors
                ? 'text-red-600 dark:text-red-400'
                : 'text-orange-700 dark:text-orange-300'
        }`}
      >
        {totalHours > 0 &&
          (complete ? (
            <Check size={14} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <AlertCircle size={14} strokeWidth={2.5} aria-hidden="true" />
          ))}
        <span>
          {/* 출퇴근·휴게시간이 비었거나 올바르지 않으면 총 근무를 계산할 수 없어 비교하지 않는다 */}
          {totalHours <= 0
            ? `공수 합계 ${formatHours(sumHours)} · 출퇴근·휴게시간을 입력하면 총 근무와 비교해요`
            : `공수 합계 ${formatHours(sumHours)} / 총 근무 ${formatHours(totalHours)}`}
          {hoursPending && ` · 안건 ${emptyHoursIdx + 1} 시간을 넣어 주세요`}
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
  // 입력 이력 칩은 이 칸에 들어와 있을 때만 보인다(칸마다 늘 펼쳐 두면 칩이 수십 개 쌓인다)
  const [focused, setFocused] = useState(false)
  return (
    <div
      className="mb-2.5"
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
    >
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
      {focused && !disabled && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {suggestions.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-2.5 pl-2.5 pr-1 py-1 rounded-full text-xs bg-white text-gray-600 ring-1 ring-gray-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
            >
              <button
                type="button"
                disabled={disabled}
                // 누르는 동안 입력칸 포커스를 잃지 않게 한다(잃으면 칩 목록이 먼저 닫혀 클릭이 빗나간다)
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChange(s)}
                className="hover:underline disabled:opacity-50"
              >
                {s}
              </button>
              {!disabled && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onDeleteSuggestion(s)}
                  aria-label={`${label} 입력 이력 "${s}" 삭제`}
                  className="w-6 h-6 -my-1 flex items-center justify-center rounded-full text-gray-500 dark:text-zinc-400 hover:text-red-600 hover:bg-gray-200 dark:hover:bg-zinc-600"
                >
                  <X size={12} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
