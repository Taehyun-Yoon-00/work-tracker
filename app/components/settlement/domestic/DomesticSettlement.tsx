'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { isHoliday } from '../../../lib/holidays'
import {
  RANK_LABELS,
  computeSettlement,
  emptyDay,
  getPeriodDates,
  getPeriodRange,
  isDayFilled,
  monthKey,
  rankFromPosition,
  routeVisibility,
  settlementMonthOf,
  shiftMonth,
  type DateStr,
  type RankLevel,
  type TripDayEntry,
} from '../../../lib/settlement/domestic'
import SegmentedControl from '../../ui/SegmentedControl'
import Button, { ICON_BUTTON_CLASS } from '../../ui/Button'
import DomesticBulkPanel from './DomesticBulkPanel'
import DomesticDayEditor from './DomesticDayEditor'
import { useDomesticMonth } from './useDomesticMonth'
import { useDomesticPricing } from './useDomesticPricing'
import { pickRankRate, resolveFuelUnitPrice } from '../../../lib/settlement/pricing'
import { INPUT_CLS, LABEL_CLS, fmt, toNum } from '../ui'
import { FIELD_LABEL_CLASS, FIELD_SKIN } from '../../ui/field'
import { PANEL_CLASS } from '../../ui/Card'
import SkeletonRows from '../../ui/SkeletonRows'

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']

interface Props {
  /** 처음 열 날짜 (근무기록 페이지에서 넘어온 날짜). 없으면 오늘이 속한 정산월을 연다. */
  initialDate?: Date
  /** 마이페이지의 직급(profiles.position) */
  position: string | null
  substituteHolidays: string[]
}

const CARD = `${PANEL_CLASS} p-4`

/**
 * 국내 출장 정산 화면 (양식: 国内出張旅費精算 — 출장여비 / 교통비 / 운전주보 3개 시트).
 *
 * 근무시간(work_logs)과 별개로 다룬다 — 출근하지 않은 날도 입력해야 하기 때문.
 * 입력은 정산월 단위로 DB(domestic_trip_settlements / domestic_trip_days)에 자동 저장된다.
 * 불러오기·자동 저장은 useDomesticMonth 훅이 맡는다.
 * 해외 출장이 추가되면 이 폴더와 나란히 overseas/ 를 만들고 settlement 페이지의 탭에서 전환한다.
 */
export default function DomesticSettlement({ initialDate, position, substituteHolidays }: Props) {
  const positionRank = rankFromPosition(position)
  const store = useDomesticMonth(settlementMonthOf(initialDate ?? new Date()), positionRank)
  const { month, data, loadStatus, saveStatus, errorMessage, update } = store
  const entries = data.entries

  const [openDate, setOpenDate] = useState<DateStr | null>(
    initialDate ? dayjs(initialDate).format('YYYY-MM-DD') : null
  )
  const [filter, setFilter] = useState<'all' | 'filled'>('all')
  // 일괄 입력은 아직 입력한 날이 없는 달에만 펼쳐서 시작한다(다 입력한 달에도 펼쳐져 모바일 첫 화면을 차지했다).
  // 사용자가 직접 열고 닫으면 그 선택을 따른다.
  const [bulkOpenChoice, setBulkOpenChoice] = useState<boolean | null>(null)
  const [exportMsg, setExportMsg] = useState<{ text: string; ok: boolean } | null>(null)
  const [exporting, setExporting] = useState(false)
  const pricingStore = useDomesticPricing()
  const { pricing } = pricingStore

  const key = monthKey(month)
  const setOdometerStart = (value: number | null) =>
    update((d) => ({ ...d, odometerStart: value }))

  // 이 달에 직급을 따로 정해 저장했으면 그 값, 아니면 마이페이지 직급
  const rank: RankLevel | null = data.rank ?? positionRank

  // 단가는 DB 단가표에서 가져온다 (코드에 고정하지 않는다)
  const rate = useMemo(() => pickRankRate(pricing.rates, month, rank), [pricing.rates, month, rank])
  const fuel = useMemo(
    () => resolveFuelUnitPrice(pricing.fuelPrices, data.vehicleTypeId, data.fuelUnitPrice, month),
    [pricing.fuelPrices, data.vehicleTypeId, data.fuelUnitPrice, month]
  )
  const fuelPrice = fuel.price
  const vehicleOptions = pricing.vehicleTypes

  const dates = useMemo(() => getPeriodDates(month), [month])
  const range = useMemo(() => getPeriodRange(month), [month])

  const isOffDay = useCallback(
    (d: DateStr) => isHoliday(dayjs(d).toDate(), substituteHolidays),
    [substituteHolidays]
  )

  const { days, totals } = useMemo(
    () => computeSettlement(dates, entries, rate, fuelPrice, data.odometerStart),
    [dates, entries, rate, fuelPrice, data.odometerStart]
  )

  // 정산 요약에 보일 계기판: 정산기간 첫날 시작 → 마지막 날 종료 시점
  const odoFirst = days[dates[0]]?.odoBefore ?? null
  const odoLast = days[dates[dates.length - 1]]?.odoAfter ?? null

  // 장소·목적 칩: 지금 펼쳐 둔 날을 뺀 나머지 날의 값 중 많이 쓴 순.
  // (입력 중인 글자가 바로 칩으로 생기는 걸 막기 위해 펼친 날은 제외한다)
  const { places, purposes } = useMemo(() => {
    const placeCount = new Map<string, number>()
    const purposeCount = new Map<string, number>()
    for (const [d, e] of Object.entries(entries)) {
      if (d === openDate) continue
      for (const p of [e.from, e.to]) {
        const t = p.trim()
        if (t) placeCount.set(t, (placeCount.get(t) ?? 0) + 1)
      }
      const pu = e.purpose.trim()
      if (pu) purposeCount.set(pu, (purposeCount.get(pu) ?? 0) + 1)
    }
    const top = (m: Map<string, number>, n: number) =>
      [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k)
    return { places: top(placeCount, 8), purposes: top(purposeCount, 4) }
  }, [entries, openDate])

  const bulkPlaces = useMemo(() => {
    const count = new Map<string, number>()
    for (const e of Object.values(entries)) {
      for (const p of [e.from, e.to]) {
        const t = p.trim()
        if (t) count.set(t, (count.get(t) ?? 0) + 1)
      }
    }
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k)
  }, [entries])

  const updateEntry = (date: DateStr, next: TripDayEntry) =>
    update((d) => ({ ...d, entries: { ...d.entries, [date]: next } }))

  // "이 날 비우기"는 자동 저장으로 바로 확정되므로, 지운 값을 잠시 들고 있다가 되돌릴 수 있게 한다
  const [lastCleared, setLastCleared] = useState<{ date: DateStr; entry: (typeof entries)[DateStr] } | null>(null)
  useEffect(() => {
    if (!lastCleared) return
    const t = setTimeout(() => setLastCleared(null), 8000)
    return () => clearTimeout(t)
  }, [lastCleared])

  // 요약 카드가 화면에 보이는지(모바일 하단 합계 바를 그 동안만 숨긴다)
  const summaryRef = useRef<HTMLDivElement>(null)
  const [summaryInView, setSummaryInView] = useState(false)
  useEffect(() => {
    const el = summaryRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setSummaryInView(e.isIntersecting), { rootMargin: '0px 0px -80px 0px' })
    io.observe(el)
    return () => io.disconnect()
    // 요약 카드는 불러오기가 끝난 뒤에 생긴다
  }, [loadStatus])

  const clearEntry = (date: DateStr) => {
    const entry = entries[date]
    update((d) => {
      const { [date]: _removed, ...rest } = d.entries
      return { ...d, entries: rest }
    })
    if (entry) setLastCleared({ date, entry })
  }

  const undoClear = () => {
    if (!lastCleared) return
    const { date, entry } = lastCleared
    update((d) => ({ ...d, entries: { ...d.entries, [date]: entry } }))
    setLastCleared(null)
  }

  const copyPrev = (date: DateStr) => {
    const prev = entries[dayjs(date).subtract(1, 'day').format('YYYY-MM-DD')]
    if (!prev) return
    // 계기판 직접 입력값은 그 날부터 새로 시작하라는 뜻이라 복사하지 않는다
    updateEntry(date, {
      ...prev,
      showRoute: { ...prev.showRoute },
      modes: [...prev.modes],
      odometer: null,
    })
  }

  // 달을 옮기기 전에 저장을 마친다. 저장에 실패하면 옮기지 않는다(입력값을 잃지 않도록).
  const moveMonth = async (diff: number) => {
    const ok = await store.changeMonth(shiftMonth(month, diff))
    if (ok) setOpenDate(null)
  }

  // 엑셀 출력: 대기 중인 변경을 먼저 저장하고, 서버가 DB에 저장된 내용으로 양식을 채운다.
  const handleExport = async () => {
    setExporting(true)
    setExportMsg(null)
    try {
      if (!(await store.flush())) {
        setExportMsg({ text: '저장하지 못해서 출력할 수 없어요. 저장 상태를 확인한 뒤 다시 시도해 주세요.', ok: false })
        return
      }
      const res = await fetch('/api/settlement/domestic/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year: month.year, month: month.month }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setExportMsg({ text: body.error || '출력에 실패했어요.', ok: false })
        return
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename\*=UTF-8''([^;]+)/)
      const filename = match
        ? decodeURIComponent(match[1])
        : `국내출장비_${month.year}_${month.month}.xlsx`
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setExportMsg({ text: '엑셀 파일을 내려받았어요.', ok: true })
    } catch {
      setExportMsg({ text: '출력 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.', ok: false })
    } finally {
      setExporting(false)
    }
  }

  const filledCount = dates.filter((d) => isDayFilled(entries[d])).length
  const bulkOpen = bulkOpenChoice ?? filledCount === 0
  const visibleDates = filter === 'filled' ? dates.filter((d) => isDayFilled(entries[d])) : dates
  // 근무기록에서 넘어온 날짜는 목록에서 살짝 강조해 준다.
  const highlightStr = initialDate ? dayjs(initialDate).format('YYYY-MM-DD') : null

  // 근무기록에서 ?date= 로 넘어온 경우에만 initialDate가 있다(사이드 드로어로 직접 열면 없음).
  // 목록이 그려진 뒤 해당 날짜 행으로 한 번만 스크롤한다.
  const didScrollToInitial = useRef(false)
  useEffect(() => {
    if (!highlightStr || didScrollToInitial.current || loadStatus !== 'ready') return
    const el = document.querySelector<HTMLElement>(`[data-settle-date="${highlightStr}"]`)
    if (!el) return
    didScrollToInitial.current = true
    // 펼쳐진 입력 영역까지 레이아웃이 자리 잡은 다음 프레임에 이동
    requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }))
  }, [highlightStr, loadStatus, visibleDates])

  // 정산월 이동 (달을 옮기기 전에 저장을 마친다)
  const monthNav = (
  <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <button type="button" aria-label="이전 정산월" onClick={() => moveMonth(-1)} className={ICON_BUTTON_CLASS}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <span className="text-sm font-semibold dark:text-white">
          {month.year}년 {month.month}월분
        </span>
        <button type="button" aria-label="다음 정산월" onClick={() => moveMonth(1)} className={ICON_BUTTON_CLASS}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
      <span className="text-xs text-gray-500 dark:text-zinc-400">
        {dayjs(range.start).format('YYYY.M.D')} ~ {dayjs(range.end).format('YYYY.M.D')}
      </span>
    </div>
  )

  // 저장 상태 — 입력하면 자동으로 저장되고, 실패하면 다시 시도할 수 있다.
  // 원인(서버 원문)은 콘솔에만 남기고, 화면에는 사용자가 할 수 있는 일만 알린다(예전에는 DB 마이그레이션 안내가 그대로 보였다)
  useEffect(() => {
    if (errorMessage) console.error('출장 정산 저장·조회 오류', errorMessage)
  }, [errorMessage])
    const noteLine = (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-gray-500 dark:text-zinc-400">
          근무시간 기록과 별도로 저장돼요. 입력하면 자동 저장돼요.
        </span>
        {saveStatus === 'saving' && <span className="shrink-0 text-gray-500">저장 중...</span>}
        {saveStatus === 'pending' && <span className="shrink-0 text-gray-500">저장 대기</span>}
        {saveStatus === 'saved' && (
          <span className="shrink-0 text-green-600 dark:text-green-400">✓ 저장됨</span>
        )}
        {saveStatus === 'error' && (
          <button
            type="button"
            onClick={store.retrySave}
            className="shrink-0 text-red-600 dark:text-red-400 underline underline-offset-2"
          >
            저장 실패 · 다시 시도
          </button>
        )}
      </div>
      {saveStatus === 'error' && (
        <p className="text-xs text-red-600 dark:text-red-400">
          저장하지 못했어요. 잠시 후 다시 시도하고, 계속되면 관리자에게 알려 주세요.
        </p>
      )}
    </div>
  )

  // 불러오는 중이거나 불러오기에 실패했을 때는 달 이동만 남기고 안내를 보여준다.
  if (loadStatus !== 'ready') {
    return (
      <div className={`${CARD} space-y-4`}>
        {noteLine}
        {monthNav}
        {loadStatus === 'loading' ? (
          <SkeletonRows rows={5} label="출장 정산" />
        ) : (
          <div className="text-center py-8 space-y-3">
            <p className="text-sm text-red-600 dark:text-red-400">
              출장 정산을 불러오지 못했어요.
              <span className="block text-xs mt-1">
                잠시 후 다시 시도하고, 계속되면 관리자에게 알려 주세요.
              </span>
            </p>
            <Button size="sm" onClick={store.reload}>
              다시 시도
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    // 오른쪽 목록이 두 행에 걸쳐 있어서 행 높이를 자동으로 두면 첫 행이 목록만큼 늘어나 요약 카드가 한참 아래로
    // 떨어졌다. 첫 행은 내용만큼(auto), 남는 높이는 둘째 행(1fr)이 받게 해 요약이 기본 정보 바로 아래에 붙는다.
    <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-4 lg:items-start">
      {/* 왼쪽(데스크톱): 정산월 · 기본 정보 · 일괄 입력 */}
      <div className={`${CARD} space-y-4 lg:col-start-1 lg:row-start-1`}>
        {noteLine}

        {monthNav}

          {/* 기본 정보: 직급 · 시작 계기판 · 단가 */}
          <div className="rounded-lg border border-gray-200 dark:border-zinc-700 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className={FIELD_LABEL_CLASS}>직급</span>
              <select
                aria-label="직급"
                value={rank ?? ''}
                onChange={(e) =>
                  update((d) => ({
                    ...d,
                    rank: e.target.value ? (Number(e.target.value) as RankLevel) : null,
                  }))
                }
                className={`min-h-9 px-2.5 py-1.5 text-sm ${FIELD_SKIN}`}
              >
                {!rank && <option value="">직급 선택</option>}
                {RANK_LABELS.map((label, i) => (
                  <option key={label} value={i + 1}>
                    {label} ({i + 1})
                  </option>
                ))}
              </select>
            </div>
            {positionRank ? (
              <p className="text-xs text-gray-500 dark:text-zinc-400">
                마이페이지 직급({RANK_LABELS[positionRank - 1]})이 기본값이에요. 이 달만 다르게
                정산해야 하면 바꿔 주세요.
              </p>
            ) : (
              <p className="text-xs text-orange-700 dark:text-orange-400">
                마이페이지 직급이 {position ? `"${position}"(사원/선임/책임/수석이 아님)` : '비어 있어'}{' '}
                자동으로 연결되지 않았어요. 위에서 직접 선택하거나 마이페이지에서 직급을 고르세요.
              </p>
            )}
            <div>
              <label className={LABEL_CLS}>시작 계기판 (km)</label>
              <input
                aria-label="시작 계기판 (km)"
                type="number"
                inputMode="numeric"
                min={0}
                value={data.odometerStart ?? ''}
                onChange={(e) => setOdometerStart(toNum(e.target.value))}
                placeholder="전월 말 누적"
                className={INPUT_CLS}
              />
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">
                이 달의 첫 값이에요. 중간에 계기판이 달라졌다면(개인 주행 등) 그 날짜의 운전주보
                입력에서 계기판을 직접 입력하세요.
              </p>
            </div>
            <div>
              <label className={LABEL_CLS}>차종 (km당 유류 단가 기준)</label>
              <select
                aria-label="차종 (km당 유류 단가 기준)"
                value={data.vehicleTypeId ?? ''}
                onChange={(e) => {
                  const value = e.target.value
                  update((d) => ({ ...d, vehicleTypeId: value || null }))
                }}
                className={INPUT_CLS}
              >
                <option value="">직접 입력</option>
                {vehicleOptions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
              {data.vehicleTypeId ? (
                fuel.lookup ? (
                  <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">
                    {fmt(fuel.lookup.price)}원/km · {fuel.lookup.fromYear}년 {fuel.lookup.fromMonth}월부터 적용된 단가
                  </p>
                ) : (
                  <p className="text-xs text-orange-700 dark:text-orange-400 mt-1">
                    이 차종의 단가가 아직 등록되지 않았어요. 총괄 관리자에게 문의해 주세요.
                  </p>
                )
              ) : (
                <div className="mt-1.5 relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={data.fuelUnitPrice ?? ''}
                    onChange={(e) => {
                      const value = toNum(e.target.value)
                      update((d) => ({ ...d, fuelUnitPrice: value }))
                    }}
                    placeholder="km당 단가를 직접 입력"
                    aria-label="km당 유류 단가 직접 입력 (원/km)"
                    className={`${INPUT_CLS} pr-14`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 dark:text-zinc-400 pointer-events-none">
                    원/km
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 기간 일괄 입력 */}
          <div>
            <button
              type="button"
              onClick={() => setBulkOpenChoice(!bulkOpen)}
              aria-expanded={bulkOpen}
              className="w-full flex items-center justify-between text-sm font-semibold text-gray-700 dark:text-zinc-200 mb-2"
            >
              <span>기간 일괄 입력</span>
              {bulkOpen ? (
                <ChevronUp size={16} className="text-gray-500" />
              ) : (
                <ChevronDown size={16} className="text-gray-500" />
              )}
            </button>
            {bulkOpen && (
              <DomesticBulkPanel
                key={key}
                dates={dates}
                entries={entries}
                isOffDay={isOffDay}
                places={bulkPlaces}
                onApply={(updates) =>
                  update((d) => ({ ...d, entries: { ...d.entries, ...updates } }))
                }
              />
            )}
          </div>
      </div>

      {/* 오른쪽(데스크톱): 날짜별 입력 목록 */}
      <div className={`${CARD} lg:col-start-2 lg:row-start-1 lg:row-span-2`}>
          {/* 날짜별 목록 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-gray-700 dark:text-zinc-200">날짜별 입력</span>
              <SegmentedControl<'all' | 'filled'>
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: '전체' },
                  { value: 'filled', label: `입력된 날 ${filledCount}` },
                ]}
              />
            </div>

            {visibleDates.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-zinc-400 text-center py-6">
                아직 입력된 날이 없어요. 위의 일괄 입력을 쓰거나 &lsquo;전체&rsquo;에서 날짜를 눌러 입력하세요.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 dark:divide-zinc-700 border-y border-gray-100 dark:border-zinc-700">
                {visibleDates.map((d) => {
                  const e = entries[d]
                  const c = days[d]
                  const expanded = openDate === d
                  const dj = dayjs(d)
                  const dow = dj.day()
                  const off = isOffDay(d)
                  const dateColor =
                    dow === 6
                      ? 'text-blue-600 dark:text-blue-400'
                      : off
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-gray-800 dark:text-zinc-200'
                  const vis = e ? routeVisibility(e) : null
                  const routeText =
                    e && (e.from.trim() || e.to.trim())
                      ? `${e.from.trim() || '?'} → ${e.to.trim() || '?'}`
                      : ''
                  const dayTotal = c.lodging + c.allowance + c.transport + c.km * (fuelPrice ?? 0)
                  return (
                    <li
                      key={d}
                      data-settle-date={d}
                      className={`py-1 scroll-mt-16 ${d === highlightStr ? 'bg-brand-50/50 dark:bg-brand-950/20' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenDate(expanded ? null : d)}
                        aria-expanded={expanded}
                        className="w-full flex items-center gap-2 px-1 py-2 text-left"
                      >
                        <span className={`w-[4.5rem] shrink-0 text-sm font-medium ${dateColor}`}>
                          {dj.format('M/D')} ({WEEKDAY[dow]})
                        </span>
                        <span className="flex-1 min-w-0">
                          {isDayFilled(e) ? (
                            <>
                              <span className="flex flex-wrap gap-1">
                                {e!.lodging > 0 && (
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-300">
                                    숙박 {e!.lodging === 1 ? 'A' : 'B'}
                                  </span>
                                )}
                                {c.transport > 0 && (
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-green-50 text-green-600 dark:bg-green-950/50 dark:text-green-300">
                                    교통 {fmt(c.transport)}
                                  </span>
                                )}
                                {c.km > 0 && (
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
                                    {fmt(c.km)}km
                                  </span>
                                )}
                                {c.odoOverridden && c.odoBefore !== null && (
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 dark:bg-zinc-700 dark:text-zinc-300">
                                    계기판 {fmt(c.odoBefore)}
                                  </span>
                                )}
                              </span>
                              {routeText && (
                                <span className="block text-xs text-gray-500 dark:text-zinc-400 truncate mt-0.5">
                                  {routeText}
                                  {vis && (
                                    <span className="text-gray-500 dark:text-zinc-400">
                                      {' '}
                                      · 표시 {[vis.s1 && '①', vis.s2 && '②', vis.s3 && '③']
                                        .filter(Boolean)
                                        .join('') || '없음'}
                                    </span>
                                  )}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-xs text-gray-500 dark:text-zinc-400">입력 없음</span>
                          )}
                        </span>
                        {dayTotal > 0 && (
                          <span className="shrink-0 text-xs text-gray-500 dark:text-zinc-400">
                            {fmt(dayTotal)}원
                          </span>
                        )}
                        {expanded ? (
                          <ChevronUp size={14} className="shrink-0 text-gray-500" />
                        ) : (
                          <ChevronDown size={14} className="shrink-0 text-gray-500" />
                        )}
                      </button>
                      {expanded && (
                        <div className="px-1 pb-2">
                          <DomesticDayEditor
                            entry={e ?? emptyDay()}
                            computed={c}
                            rate={rate}
                            places={places}
                            purposes={purposes}
                            canCopyPrev={
                              !!entries[dayjs(d).subtract(1, 'day').format('YYYY-MM-DD')] &&
                              isDayFilled(entries[dayjs(d).subtract(1, 'day').format('YYYY-MM-DD')])
                            }
                            onChange={(next) => updateEntry(d, next)}
                            onCopyPrev={() => copyPrev(d)}
                            onClear={() => clearEntry(d)}
                          />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
      </div>

      {/* 왼쪽 아래: 정산 요약 · 출력 */}
      {/* 긴 목록을 내려가며 입력하는 동안에도 합계와 출력이 보이게 PC에서는 화면에 붙여 둔다 */}
      <div id="settlement-summary" ref={summaryRef} className={`${CARD} space-y-4 lg:col-start-1 lg:row-start-2 lg:sticky lg:top-[3.75rem]`}>
          {/* 합계 */}
          <div className="rounded-lg bg-gray-50 dark:bg-zinc-900/40 border border-gray-200 dark:border-zinc-700 p-3">
            <p className="text-sm font-semibold text-gray-700 dark:text-zinc-200 mb-2">정산 요약</p>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-gray-500 dark:text-zinc-400">
                  ① 출장여비
                  <span className="block text-xs text-gray-500 dark:text-zinc-400">
                    숙박 {totals.lodgingDays}일 · 숙박비 {fmt(totals.lodging)} + 일당 {fmt(totals.allowance)}
                  </span>
                </dt>
                <dd className="font-medium dark:text-zinc-200">{fmt(totals.sheet1)}원</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-gray-500 dark:text-zinc-400">
                  ② 교통비
                  <span className="block text-xs text-gray-500 dark:text-zinc-400">
                    운임 {fmt(totals.fare)} · 통행료 {fmt(totals.toll)} · 주차료 {fmt(totals.parking)}
                  </span>
                </dt>
                <dd className="font-medium dark:text-zinc-200">{fmt(totals.sheet2)}원</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-gray-500 dark:text-zinc-400">
                  ③ 운전주보
                  <span className="block text-xs text-gray-500 dark:text-zinc-400">
                    {fmt(totals.km)}km × {fmt(fuelPrice ?? 0)}원 · 운행 {totals.driveDays}일
                    {odoFirst !== null &&
                      odoLast !== null &&
                      ` · 계기판 ${fmt(odoFirst)} → ${fmt(odoLast)}`}
                  </span>
                </dt>
                <dd className="font-medium dark:text-zinc-200">{fmt(totals.sheet3)}원</dd>
              </div>
              <div className="flex justify-between gap-2 border-t border-gray-200 dark:border-zinc-700 pt-2">
                <dt className="font-semibold dark:text-white">합계</dt>
                <dd className="font-semibold text-brand-600 dark:text-brand-400">{fmt(totals.grand)}원</dd>
              </div>
            </dl>
            {pricingStore.status === 'error' && (
              <p className="text-xs text-red-600 dark:text-red-400 mt-2">
                단가표를 불러오지 못해 금액이 0원으로 보여요. {pricingStore.error}{' '}
                <button type="button" onClick={pricingStore.reload} className="underline">
                  다시 불러오기
                </button>
              </p>
            )}
            {pricingStore.status === 'ready' && !rate && (
              <p className="text-xs text-orange-700 dark:text-orange-400 mt-2">
                {rank
                  ? '이 달에 적용되는 직급별 단가표가 없어 숙박비·일당이 0원으로 계산돼요. 총괄 관리자에게 문의해 주세요.'
                  : '직급을 알 수 없어 숙박비·일당이 0원으로 계산돼요.'}
              </p>
            )}
            {totals.km > 0 && fuelPrice === null && (
              <p className="text-xs text-orange-700 dark:text-orange-400 mt-2">
                km당 단가를 알 수 없어 유류비가 0원으로 계산돼요. 차종을 선택하거나 단가를 입력해 주세요.
              </p>
            )}
          </div>

          {/* 액션 */}
          <div className="space-y-2">
            <Button fullWidth disabled={exporting} onClick={handleExport}>
              {exporting ? '출력 중...' : `${month.month}월분 엑셀 출력`}
            </Button>
            {exportMsg && (
              <p
                role={exportMsg.ok ? 'status' : 'alert'}
                className={`text-xs text-center ${exportMsg.ok ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
              >
                {exportMsg.text}
              </p>
            )}
          </div>
      </div>

      {/* 모바일: 날짜 목록이 길어 합계·저장 상태가 입력 위치에서 멀다. 요약 카드가 안 보일 때만 하단에 붙여 보여 준다. */}
      {!summaryInView && (
        <div className="fixed inset-x-0 bottom-20 md:bottom-4 z-30 px-2 lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 rounded-xl bg-white/95 px-4 py-2.5 shadow-lg ring-1 ring-gray-200 backdrop-blur dark:bg-zinc-800/95 dark:ring-zinc-700">
            <div className="min-w-0 text-sm">
              <span className="text-gray-600 dark:text-zinc-400">합계 </span>
              <span className="font-semibold tabular-nums text-gray-900 dark:text-white">{fmt(totals.grand)}원</span>
              <span className={`ml-2 text-xs ${saveStatus === 'error' ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-zinc-400'}`}>
                {saveStatus === 'saving'
                  ? '저장 중...'
                  : saveStatus === 'pending'
                    ? '저장 대기'
                    : saveStatus === 'error'
                      ? '저장 실패'
                      : '저장됨'}
              </span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="shrink-0"
              onClick={() => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              요약·출력
            </Button>
          </div>
        </div>
      )}
      {/* 하단 바가 마지막 줄을 가리지 않게 자리를 비워 둔다 */}
      <div aria-hidden="true" className="h-16 lg:hidden" />

      {lastCleared && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-36 md:bottom-20 z-40 flex justify-center px-2"
        >
          <div className="flex items-center gap-3 rounded-xl bg-gray-900 px-4 py-2.5 text-sm text-white shadow-lg dark:bg-zinc-700">
            <span>{dayjs(lastCleared.date).format('M/D')} 입력을 비웠어요.</span>
            <button
              type="button"
              onClick={undoClear}
              className="font-semibold text-brand-200 underline-offset-2 hover:underline"
            >
              되돌리기
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
