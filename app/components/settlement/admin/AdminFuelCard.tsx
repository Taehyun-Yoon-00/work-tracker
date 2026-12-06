'use client'

import { useEffect, useMemo, useState } from 'react'
import { useConfirm } from '../../ui/useConfirm'
import { X } from 'lucide-react'
import Button from '../../ui/Button'
import { settlementMonthOf } from '../../../lib/settlement/domestic'
import {
  listFuelVersions,
  pickFuelPrice,
  pickFuelVersion,
  type DomesticPricing,
} from '../../../lib/settlement/pricing'
import { postPricingAction } from '../../../lib/settlement/pricingApi'
import { INPUT_CLS, LABEL_CLS, toNum } from '../ui'
import { PANEL_CLASS } from '../../ui/Card'

interface Props {
  pricing: DomesticPricing
  onChanged: () => void
}

const keyOf = (v: { year: number; month: number }) => `${v.year}-${String(v.month).padStart(2, '0')}`

/**
 * 차종별 km당 유류 단가. 직급별 숙박비·일당과 같은 방식으로, 단가가 바뀔 때만 "적용 시작월"을 하나 더
 * 추가한다. 각 정산월에는 그 달 이전에 시작한 가장 최근 단가가 적용되므로 지난 달 정산은 바뀌지 않는다.
 */
export default function AdminFuelCard({ pricing, onChanged }: Props) {
  // 브라우저 기본 확인창 대신 앱 확인창을 쓴다(다크 모드·문구·포커스가 다른 화면과 같게)
  const { confirm, dialog: confirmDialog } = useConfirm()
  const versions = useMemo(() => listFuelVersions(pricing.fuelPrices), [pricing.fuelPrices])
  const thisMonth = useMemo(() => settlementMonthOf(new Date()), [])
  const current = useMemo(
    () => pickFuelVersion(pricing.fuelPrices, thisMonth),
    [pricing.fuelPrices, thisMonth]
  )

  // 처음부터 현재 적용 중인 버전을 골라 둔다 (마운트 직후 뒤늦게 바뀌면 입력값을 덮어쓸 수 있다)
  const [selected, setSelected] = useState<string>(() => {
    const first = current ?? versions[0]
    return first ? keyOf(first) : 'new'
  })
  const [newYear, setNewYear] = useState(thisMonth.year)
  const [newMonth, setNewMonth] = useState(thisMonth.month)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [newLabel, setNewLabel] = useState('')

  // 입력칸 값 = 선택한 적용 시작월의 저장값 위에 사용자가 고친 칸만 얹은 것.
  // (저장값을 입력 상태로 복사해 동기화하면, 다른 카드 저장으로 단가가 다시 로드될 때 입력 중인 값과 경합한다)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const dirty = Object.keys(edits).length > 0

  const isNew = selected === 'new'
  const target = isNew
    ? { year: newYear, month: newMonth }
    : (() => {
        const [y, m] = selected.split('-').map(Number)
        return { year: y, month: m }
      })()

  const base = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const v of pricing.vehicleTypes) {
      if (isNew) {
        // 새 단가표는 그 시점에 적용되던 값(없으면 가장 최근 값)을 복사해서 시작한다
        const p =
          pickFuelPrice(pricing.fuelPrices, v.id, { year: newYear, month: newMonth }) ??
          pickFuelPrice(pricing.fuelPrices, v.id, { year: 2100, month: 12 })
        map[v.id] = p ? String(p.price) : ''
      } else {
        const row = pricing.fuelPrices.find(
          (r) =>
            r.vehicle_type_id === v.id && r.year === target.year && r.month === target.month
        )
        map[v.id] = row ? String(row.price) : ''
      }
    }
    return map
    // target은 selected/newYear/newMonth에서 나오는 값이라 원시값만 의존성에 둔다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pricing, isNew, newYear, newMonth, target.year, target.month])
  const valueOf = (id: string) => edits[id] ?? base[id] ?? ''

  // 선택한 버전이 삭제 등으로 사라지면 현재 적용 중인 버전으로 돌아간다
  useEffect(() => {
    if (selected === 'new') return
    if (versions.some((v) => keyOf(v) === selected)) return
    const fallback = current ?? versions[0]
    setSelected(fallback ? keyOf(fallback) : 'new')
  }, [versions, current, selected])

  const changeSelected = async (value: string) => {
    if (
      dirty &&
      !(await confirm({
        title: '저장하지 않은 변경이 있어요',
        description: '다른 단가표로 바꾸면 입력한 값이 사라져요.',
        confirmLabel: '바꾸기',
        tone: 'danger',
      }))
    )
      return
    setEdits({})
    setSelected(value)
  }

  const save = async () => {
    setMessage(null)
    const prices = []
    let filled = 0
    for (const v of pricing.vehicleTypes) {
      const raw = valueOf(v.id).trim()
      if (raw === '') {
        // 비워 두면 이 적용 시작월에는 값이 없고, 이전 단가표의 값이 그대로 적용된다
        prices.push({ vehicle_type_id: v.id, price: null })
        continue
      }
      const n = toNum(raw)
      if (n === null || !Number.isInteger(n)) {
        setMessage({ ok: false, text: `${v.label}의 단가를 0 이상의 정수로 입력해 주세요.` })
        return
      }
      prices.push({ vehicle_type_id: v.id, price: n })
      filled += 1
    }
    if (filled === 0) {
      setMessage({
        ok: false,
        text: isNew
          ? '단가를 하나 이상 입력해 주세요.'
          : "단가를 모두 비울 수는 없어요. 단가표를 없애려면 '이 단가표 삭제'를 쓰세요.",
      })
      return
    }
    if (isNew && versions.some((v) => keyOf(v) === keyOf(target))) {
      setMessage({ ok: false, text: '이미 그 적용 시작월의 단가표가 있어요. 목록에서 골라 수정해 주세요.' })
      return
    }
    setBusy(true)
    const result = await postPricingAction('saveFuelPrices', { ...target, prices })
    setBusy(false)
    if (!result.ok) {
      setMessage({ ok: false, text: result.error })
      return
    }
    setMessage({ ok: true, text: `${target.year}년 ${target.month}월부터 적용되는 유류 단가를 저장했어요.` })
    setEdits({})
    setSelected(keyOf(target))
    onChanged()
  }

  const removeVersion = async () => {
    if (isNew) return
    if (
      !(await confirm({
        title: `${target.year}년 ${target.month}월부터 적용하던 유류 단가표를 삭제할까요?`,
        description: '이 단가표가 적용되던 달은 이전 단가표로 계산돼요.',
        confirmLabel: '삭제',
        tone: 'danger',
      }))
    )
      return
    setBusy(true)
    // 그 적용 시작월의 모든 차종 값을 지우면 단가표 자체가 사라진다
    const prices = pricing.vehicleTypes.map((v) => ({ vehicle_type_id: v.id, price: null }))
    const result = await postPricingAction('saveFuelPrices', { ...target, prices })
    setBusy(false)
    if (!result.ok) {
      setMessage({ ok: false, text: result.error })
      return
    }
    setMessage({ ok: true, text: '단가표를 삭제했어요.' })
    setEdits({})
    setSelected('')
    onChanged()
  }

  const addType = async () => {
    const label = newLabel.trim()
    if (!label) return
    setBusy(true)
    const result = await postPricingAction('addVehicleType', { label })
    setBusy(false)
    if (!result.ok) {
      setMessage({ ok: false, text: result.error })
      return
    }
    setNewLabel('')
    setMessage({ ok: true, text: `차종 "${label}"을 추가했어요. 위에서 단가를 입력해 주세요.` })
    onChanged()
  }

  const removeType = async (id: string, label: string) => {
    if (
      !(await confirm({
        title: `"${label}" 차종을 삭제할까요?`,
        description:
          '이 차종의 유류 단가도 함께 삭제돼요. 이미 이 차종으로 저장된 정산은 당시 단가가 직접 입력 값으로 남아서 금액은 그대로예요.',
        confirmLabel: '삭제',
        tone: 'danger',
      }))
    )
      return
    setBusy(true)
    const result = await postPricingAction('deleteVehicleType', { id })
    setBusy(false)
    if (!result.ok) {
      setMessage({ ok: false, text: result.error })
      return
    }
    setEdits((cur) => {
      const { [id]: _removed, ...rest } = cur
      return rest
    })
    setMessage({ ok: true, text: `차종 "${label}"을 삭제했어요.` })
    onChanged()
  }

  return (
    <section className={`${PANEL_CLASS} p-4 space-y-3`}>
      <div>
        <h2 className="font-semibold dark:text-white">차종별 유류 단가 (km당)</h2>
        <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
          단가가 바뀔 때만 새 단가표를 추가해요. 각 정산월에는 그 달 이전에 시작한 가장 최근
          단가표가 적용되고, 새 단가표를 추가해도 이미 지난 달 정산은 바뀌지 않아요.
          {current && ` (이번 정산월에는 ${current.year}년 ${current.month}월 시작분이 적용 중)`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 items-end">
        <div>
          <label className={LABEL_CLS}>적용 시작월</label>
          <select
            aria-label="적용 시작월"
            value={selected}
            onChange={(e) => changeSelected(e.target.value)}
            className={INPUT_CLS}
          >
            {versions.map((v) => (
              <option key={keyOf(v)} value={keyOf(v)}>
                {v.year}년 {v.month}월부터
                {current && keyOf(current) === keyOf(v) ? ' (현재 적용 중)' : ''}
              </option>
            ))}
            <option value="new">+ 새 단가표 추가</option>
          </select>
        </div>
        {isNew && (
          <div className="flex gap-2">
            <div className="flex-1">
              <label className={LABEL_CLS}>연도</label>
              <input
                aria-label="연도"
                type="number"
                value={newYear}
                min={2000}
                max={2100}
                onChange={(e) => setNewYear(Number(e.target.value))}
                className={INPUT_CLS}
              />
            </div>
            <div className="w-20">
              <label className={LABEL_CLS}>월</label>
              <input
                aria-label="월"
                type="number"
                value={newMonth}
                min={1}
                max={12}
                onChange={(e) => setNewMonth(Number(e.target.value))}
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}
      </div>
      {isNew && (
        <p className="text-xs text-gray-500 dark:text-zinc-400 -mt-1">
          정산월 기준이에요. 예) 2027년 1월 = 2026.12.16~2027.1.15 정산분부터 적용. 값은 그 시점에
          적용되던 단가를 복사해서 시작해요.
        </p>
      )}

      {pricing.vehicleTypes.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-zinc-400 py-2">
          등록된 차종이 없어요. 아래에서 차종을 추가해 주세요.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-zinc-700">
          {pricing.vehicleTypes.map((v) => (
            <li key={v.id} className="py-2">
              <div className="flex items-center gap-2">
                <span className="flex-1 min-w-0 text-sm dark:text-zinc-200 break-words">{v.label}</span>
                <div className="relative w-28 shrink-0">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={valueOf(v.id)}
                    placeholder="미입력"
                    aria-label={`${v.label} km당 유류 단가`}
                    onChange={(e) => {
                      const value = e.target.value
                      setEdits((cur) => ({ ...cur, [v.id]: value }))
                    }}
                    className={`${INPUT_CLS} pr-9`}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500 pointer-events-none">
                    원/km
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`${v.label} 삭제`}
                  title="차종 삭제"
                  disabled={busy}
                  onClick={() => removeType(v.id, v.label)}
                  className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-gray-500 dark:text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={dirty ? 'primary' : 'secondary'}
          disabled={busy || pricing.vehicleTypes.length === 0}
          onClick={save}
        >
          {busy ? '저장 중...' : isNew ? '새 단가표 저장' : '변경 저장'}
        </Button>
        {!isNew && versions.length > 1 && (
          <button
            type="button"
            disabled={busy}
            onClick={removeVersion}
            className="text-xs px-3 py-1.5 rounded-lg text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/60 disabled:opacity-50"
          >
            이 단가표 삭제
          </button>
        )}
        {dirty && <span className="text-xs text-orange-700 dark:text-orange-400">저장하지 않은 변경이 있어요</span>}
      </div>
      {!isNew && (
        <p className="text-xs text-gray-500 dark:text-zinc-400">
          기존 단가표를 고쳐 저장하면 그 단가표가 적용되는 모든 달의 금액이 바뀌어요. 지난 달은
          그대로 두려면 &lsquo;새 단가표 추가&rsquo;를 쓰세요.
        </p>
      )}

      <div className="border-t border-gray-100 dark:border-zinc-700 pt-3">
        <label htmlFor="new-vehicle-type" className={LABEL_CLS}>차종 추가</label>
        <div className="flex gap-2">
          <input
            id="new-vehicle-type"
            type="text"
            value={newLabel}
            maxLength={50}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="예) 하이브리드 1990cc 미만"
            className={INPUT_CLS}
          />
          <Button size="sm" variant="tint" disabled={busy || !newLabel.trim()} onClick={addType} className="shrink-0 whitespace-nowrap">
            추가
          </Button>
        </div>
      </div>

      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`text-xs ${message.ok ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>{message.text}</p>
      )}
      {confirmDialog}
    </section>
  )
}
