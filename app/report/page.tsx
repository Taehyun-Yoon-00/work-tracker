'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet, Loader2, UploadCloud } from 'lucide-react'
import { useRouter } from 'next/navigation'
import dayjs from 'dayjs'
import { supabase } from '../lib/supabase'
import { getSettlementPeriod } from '../lib/dates'
import Button, { ICON_BUTTON_CLASS } from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import SectionHeader from '../components/ui/SectionHeader'
import SkeletonRows from '../components/ui/SkeletonRows'
import { FIELD_SKIN } from '../components/ui/field'
import { PANEL_CLASS } from '../components/ui/Card'
import LoadError from '../components/ui/LoadError'

interface MatterRow {
  category: string
  hours: number
  matter_place: string | null
  matter_division: string | null
  matter_content: string | null
  matter_cost_code: string | null
}

interface MatterSummary {
  key: string
  name: string
  hours: number
}

function matterDisplayName(row: MatterRow): string {
  if (row.category !== '청구안건') return row.category
  const label = row.matter_content?.trim() || row.matter_place?.trim() || '청구 안건'
  return row.matter_cost_code?.trim() ? `${label} (${row.matter_cost_code.trim()})` : label
}

interface TemplateInfo {
  filename: string
  uploadedAt: string
  uploadedBy: string
}

// 출력 양식 종류. report_templates.kind / 출력 API와 1:1로 대응한다.
type ExportKind = 'support_list' | 'attendance'

const EXPORT_CONFIG: Record<ExportKind, { label: string; endpoint: string; defaultName: string }> = {
  support_list: {
    label: '서포트리스트',
    endpoint: '/api/report/export-excel',
    defaultName: '서포트리스트',
  },
  attendance: {
    label: '근무관리표',
    endpoint: '/api/report/export-attendance',
    defaultName: '근무관리표',
  },
}
const EXPORT_KINDS: ExportKind[] = ['support_list', 'attendance']

export default function ReportPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const today = useMemo(() => dayjs(), [])
  const [targetYear, setTargetYear] = useState(today.year())
  const [targetMonth, setTargetMonth] = useState(today.month() + 1) // 1-12
  const [summary, setSummary] = useState<MatterSummary[]>([])
  const [loading, setLoading] = useState(false)
  // 조회 실패를 "기록 없음"과 구분한다
  const [summaryError, setSummaryError] = useState(false)

  // 엑셀 출력(서포트리스트/근무관리표) 관련 상태 — 한 번에 하나만 출력한다.
  const [exporting, setExporting] = useState<ExportKind | null>(null)
  const [exportMessage, setExportMessage] = useState('')
  // 출력 성공 알림. 모바일 앱에서는 내려받기 표시가 잘 안 보여 여러 번 누르게 된다.
  const [exportDone, setExportDone] = useState('')
  // 이미 양식이 있을 때 새 파일로 교체하기 전에 묻는다(전 직원이 쓰는 양식이 끌어다 놓는 순간 바뀌었다)
  const [pendingUpload, setPendingUpload] = useState<{ kind: ExportKind; file: File } | null>(null)
  // 월을 빠르게 넘길 때 늦게 도착한 이전 달 응답이 현재 달 표를 덮지 않게 마지막 요청만 반영한다
  const summaryRequestRef = useRef(0)

  // 출력 양식 업로드는 총괄 관리자/마스터만 볼 수 있다. (일반 사용자는 본인 데이터가 채워진 결과물만 받는다)
  const [canManageTemplate, setCanManageTemplate] = useState(false)
  const [templateInfo, setTemplateInfo] = useState<Record<ExportKind, TemplateInfo | null>>({
    support_list: null,
    attendance: null,
  })
  const [uploadingTemplate, setUploadingTemplate] = useState<ExportKind | null>(null)
  const [templateMessage, setTemplateMessage] = useState<{ kind: ExportKind; text: string; ok: boolean } | null>(
    null
  )

  const fetchTemplateInfo = async (kind: ExportKind) => {
    // 서버 오류면 응답이 JSON이 아닐 수 있어(HTML 500 등), 상태를 먼저 보고 파싱 실패도 받아 낸다
    try {
      const res = await fetch(`/api/admin/report-template?kind=${kind}`)
      if (!res.ok) return
      const data = await res.json()
      setTemplateInfo((prev) => ({ ...prev, [kind]: data.template }))
    } catch (e) {
      console.error('양식 정보 조회 실패', e)
    }
  }

  useEffect(() => {
    const getUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      setUser(user)

      // 총괄 관리자/마스터 여부 확인 — 출력 양식 업로드 카드 노출 여부에만 쓴다.
      // (실제 권한 검사는 /api/admin/report-template 라우트가 서버에서 다시 한다.)
      const [{ data: profileData }, { data: generalAdminRow }] = await Promise.all([
        supabase.from('profiles').select('is_master').eq('id', user.id).single(),
        supabase.from('general_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
      ])
      const isAllowed = !!profileData?.is_master || !!generalAdminRow
      setCanManageTemplate(isAllowed)
      if (isAllowed) EXPORT_KINDS.forEach(fetchTemplateInfo)
    }
    getUser()
  }, [])

  const handleTemplateUpload = async (kind: ExportKind, file: File) => {
    setUploadingTemplate(kind)
    setTemplateMessage(null)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('kind', kind)
    // 네트워크 오류나 JSON이 아닌 응답(용량 초과 등)에서도 "업로드 중..."에 멈추지 않게 finally에서 푼다
    try {
      const res = await fetch('/api/admin/report-template', { method: 'POST', body: formData })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.error) {
        setTemplateMessage({
          kind,
          text: data.error || '양식을 올리지 못했어요. 잠시 후 다시 시도해 주세요.',
          ok: false,
        })
      } else {
        setTemplateMessage({ kind, text: `${EXPORT_CONFIG[kind].label} 양식이 업로드됐어요!`, ok: true })
        fetchTemplateInfo(kind)
      }
    } catch (e) {
      console.error('양식 업로드 실패', e)
      setTemplateMessage({ kind, text: '양식을 올리지 못했어요. 인터넷 연결을 확인해 주세요.', ok: false })
    } finally {
      setUploadingTemplate(null)
    }
  }

  const handleExport = async (kind: ExportKind) => {
    const config = EXPORT_CONFIG[kind]
    setExporting(kind)
    setExportMessage('')
    setExportDone('')
    // 네트워크가 끊겨 fetch·blob이 예외를 던져도 버튼이 "만드는 중..."에 멈추지 않게 finally에서 푼다
    try {
      const res = await fetch(config.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year: targetYear, month: targetMonth }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setExportMessage(data.error || '출력에 실패했어요.')
        return
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename\*=UTF-8''([^;]+)/)
      const filename = match
        ? decodeURIComponent(match[1])
        : `${config.defaultName}_${targetYear}_${targetMonth}.xlsx`

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setExportDone(`${config.label} 파일을 내려받았어요.`)
    } catch (e) {
      console.error('엑셀 출력 실패', e)
      setExportMessage('출력하지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.')
    } finally {
      setExporting(null)
    }
  }

  // 선택한 "당월"을 기준으로 전월 16일 ~ 당월 15일 범위를 계산.
  // 이 규칙은 팀 상세 페이지와도 같아서 lib/dates.ts의 getSettlementPeriod를 함께 쓴다.
  const { periodStart, periodEnd } = useMemo(() => {
    const targetMonthStart = dayjs(`${targetYear}-${String(targetMonth).padStart(2, '0')}-01`)
    const { start, end } = getSettlementPeriod(targetMonthStart)
    return { periodStart: start, periodEnd: end }
  }, [targetYear, targetMonth])

  useEffect(() => {
    if (user) fetchSummary()
  }, [user, periodStart, periodEnd])

  const fetchSummary = async () => {
    const requestId = ++summaryRequestRef.current
    setLoading(true)
    const { data, error } = await supabase
      .from('work_log_matters')
      .select(
        'category, hours, matter_place, matter_division, matter_content, matter_cost_code, work_logs!inner(date, user_id)'
      )
      .eq('work_logs.user_id', user.id)
      .gte('work_logs.date', periodStart)
      .lte('work_logs.date', periodEnd)

    if (requestId !== summaryRequestRef.current) return
    if (error) {
      console.error('리포트 조회 실패:', error.message)
      setSummary([])
      setSummaryError(true)
      setLoading(false)
      return
    }
    setSummaryError(false)

    const grouped = new Map<string, number>()
    ;(data || []).forEach((row: any) => {
      const name = matterDisplayName(row)
      grouped.set(name, (grouped.get(name) || 0) + Number(row.hours))
    })

    const rows: MatterSummary[] = Array.from(grouped.entries())
      .map(([name, hours]) => ({ key: name, name, hours: Math.round(hours * 100) / 100 }))
      .sort((a, b) => b.hours - a.hours)

    setSummary(rows)
    setLoading(false)
  }

  const totalHours = Math.round(summary.reduce((acc, r) => acc + r.hours, 0) * 100) / 100

  const moveMonth = (diff: number) => {
    const next = dayjs(`${targetYear}-${String(targetMonth).padStart(2, '0')}-01`).add(
      diff,
      'month'
    )
    changePeriod(next.year(), next.month() + 1)
  }

  // 달을 바꾸면 이전 달의 출력 결과·오류 문구는 지운다
  const changePeriod = (year: number, month: number) => {
    setTargetYear(year)
    setTargetMonth(month)
    setExportMessage('')
    setExportDone('')
  }


  // 이미 양식이 있으면 교체 확인을 거치고, 없으면 바로 올린다. 확장자는 끌어다 놓을 때도 검사한다.
  const requestUpload = (kind: ExportKind, file: File) => {
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setTemplateMessage({
        kind,
        text: '.xlsx 파일만 올릴 수 있어요. .xls는 Excel에서 "다른 이름으로 저장 → Excel 통합 문서(.xlsx)"로 바꿔 주세요.',
        ok: false,
      })
      return
    }
    if (templateInfo[kind]) setPendingUpload({ kind, file })
    else handleTemplateUpload(kind, file)
  }

  // 연도 선택지: 5년 전 ~ 내년. 12월에서 다음 달(내년 1월)로 넘길 수 있고, 그때 select에 해당 연도가
  // 없으면 상태는 바뀌었는데 화면에는 이전 연도가 남아 보이므로, 현재 선택된 연도는 항상 포함한다.
  const yearOptions = useMemo(() => {
    const nowYear = today.year()
    const maxYear = Math.max(nowYear + 1, targetYear)
    const minYear = Math.min(nowYear - 5, targetYear)
    const years: number[] = []
    for (let y = maxYear; y >= minYear; y--) years.push(y)
    return years
  }, [today, targetYear])

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight dark:text-white">리포트</h1>
        </div>

        {/* 년/월 선택 */}
        <div className={`${PANEL_CLASS} p-4 mb-4`}>
          <div className="flex items-center justify-center gap-2">
            <button onClick={() => moveMonth(-1)} aria-label="이전 달" className={ICON_BUTTON_CLASS}>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>

            <select
              aria-label="연도"
              value={targetYear}
              onChange={(e) => changePeriod(Number(e.target.value), targetMonth)}
              className={`min-h-10 px-2.5 py-1.5 text-base sm:text-sm ${FIELD_SKIN}`}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}년
                </option>
              ))}
            </select>

            <select
              aria-label="월"
              value={targetMonth}
              onChange={(e) => changePeriod(targetYear, Number(e.target.value))}
              className={`min-h-10 px-2.5 py-1.5 text-base sm:text-sm ${FIELD_SKIN}`}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {m}월
                </option>
              ))}
            </select>

            <button onClick={() => moveMonth(1)} aria-label="다음 달" className={ICON_BUTTON_CLASS}>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
          {/* "12월"은 달력의 12월이 아니라 정산월(전월 16일~당월 15일)이다. 출장 정산과 같은 "○월분"으로 부른다. */}
          <p className="text-center text-xs text-gray-600 dark:text-zinc-400 mt-2">
            <span className="font-medium">{targetMonth}월분</span> · {dayjs(periodStart).format('YYYY.M.D')} ~{' '}
            {dayjs(periodEnd).format('YYYY.M.D')}
          </p>

          {/* 엑셀 출력 — 총괄 관리자가 올려둔 양식에 본인의 이 기간 기록을 채워 넣는다 */}
          <div className="grid grid-cols-2 gap-2 mt-3">
            {/* 진한 버튼은 화면에 하나만: 서포트리스트가 주 버튼, 근무관리표는 보조 버튼 */}
            {EXPORT_KINDS.map((kind, i) => (
              <Button
                key={kind}
                variant={i === 0 ? 'primary' : 'secondary'}
                onClick={() => handleExport(kind)}
                disabled={exporting !== null}
              >
                {exporting === kind ? (
                  <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Download aria-hidden="true" className="size-4" />
                )}
                {exporting === kind ? '만드는 중...' : `${EXPORT_CONFIG[kind].label} 출력`}
              </Button>
            ))}
          </div>
          {exportDone && (
            <p role="status" className="text-xs text-green-700 dark:text-green-400 text-center mt-2">
              {exportDone}
            </p>
          )}
          {exportMessage && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 text-center mt-2">
              {exportMessage}
            </p>
          )}
        </div>

        {/* 안건별 합계시간 — 화면의 핵심 데이터라 출력 바로 아래에 두고, 관리자용 양식 관리는 맨 아래로 내린다 */}
        <div className={`${PANEL_CLASS} p-4`}>
          <SectionHeader className="mb-2">내 안건별 근무시간</SectionHeader>
          {loading ? (
            <SkeletonRows rows={4} label="안건별 근무시간" />
          ) : summaryError ? (
            <LoadError message="안건별 시간을 불러오지 못했어요." onRetry={fetchSummary} />
          ) : summary.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-zinc-400 text-center py-6">
              해당 기간에 기록된 근무가 없어요.
            </p>
          ) : (
            <table className="w-full text-sm">
              <caption className="sr-only">{targetMonth}월분 내 안건별 근무시간</caption>
              <thead>
                <tr className="border-b dark:border-zinc-700 text-left text-gray-500 dark:text-zinc-400">
                  <th className="py-2 font-medium">안건명</th>
                  <th className="py-2 font-medium text-right">합계 시간</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((row) => (
                  <tr key={row.key} className="border-b last:border-0 dark:border-zinc-700">
                    <td className="py-2.5 pr-2 dark:text-zinc-200 break-words">{row.name}</td>
                    <td className="py-2.5 text-right font-medium dark:text-zinc-200 whitespace-nowrap">
                      {row.hours.toFixed(2)}시간
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="pt-3 font-semibold dark:text-white">합계</td>
                  <td className="pt-3 text-right font-semibold dark:text-white whitespace-nowrap">
                    {totalHours.toFixed(2)}시간
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        {/* 출력 양식 관리 (총괄 관리자/마스터 전용) */}
        {canManageTemplate && (
          <div className={`${PANEL_CLASS} p-4 mt-4`}>
            <SectionHeader className="mb-1">출력 양식 관리</SectionHeader>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mb-3">
              출력에 쓰는 엑셀 양식(.xlsx)이에요. 새로 업로드하면 그 다음 출력부터 바로 최신 양식이
              적용돼요.
            </p>
            <div className="divide-y dark:divide-zinc-700">
              {EXPORT_KINDS.map((kind) => {
                const info = templateInfo[kind]
                return (
                  <div key={kind} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-medium dark:text-zinc-200 mb-1">
                      {EXPORT_CONFIG[kind].label} 양식
                    </p>
                    {info ? (
                      <p className="text-xs text-gray-500 dark:text-zinc-400 mb-2">
                        현재 양식: <span className="font-medium">{info.filename}</span>
                        <br />
                        {dayjs(info.uploadedAt).format('YYYY.MM.DD HH:mm')} · {info.uploadedBy} 업로드
                      </p>
                    ) : (
                      <p className="text-xs text-orange-700 dark:text-orange-400 mb-2">
                        아직 업로드된 양식이 없어요. 업로드 전에는 이 엑셀을 출력할 수 없어요.
                      </p>
                    )}
                    <TemplateDropzone
                      label={`${EXPORT_CONFIG[kind].label} 양식 파일 업로드`}
                      uploading={uploadingTemplate === kind}
                      disabled={uploadingTemplate !== null}
                      onFile={(file) => requestUpload(kind, file)}
                    />
                    {templateMessage?.kind === kind && (
                      <p
                        role={templateMessage.ok ? 'status' : 'alert'}
                        className={`text-xs mt-2 ${
                          templateMessage.ok ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {templateMessage.text}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

      </div>

      <ConfirmDialog
        open={!!pendingUpload}
        title={pendingUpload ? `${EXPORT_CONFIG[pendingUpload.kind].label} 양식을 바꿀까요?` : ''}
        description={
          pendingUpload
            ? `지금 양식(${templateInfo[pendingUpload.kind]?.filename ?? ''})이 ${pendingUpload.file.name}로 바뀌고, 다음 출력부터 모든 직원에게 적용돼요.`
            : undefined
        }
        confirmLabel="양식 바꾸기"
        onCancel={() => setPendingUpload(null)}
        onConfirm={() => {
          if (pendingUpload) handleTemplateUpload(pendingUpload.kind, pendingUpload.file)
          setPendingUpload(null)
        }}
      />
    </div>
  )
}

/**
 * 엑셀 양식 업로드 영역 (Untitled UI file upload). 눌러서 고르거나 파일을 끌어다 놓는다.
 * 실제 input은 화면에서 숨기되 키보드로 갈 수 있게 남겨 두고, 포커스 표시는 바깥 영역에 그린다.
 */
function TemplateDropzone({
  label,
  uploading,
  disabled,
  onFile,
}: {
  label: string
  uploading: boolean
  disabled: boolean
  onFile: (file: File) => void
}) {
  const [dragging, setDragging] = useState(false)

  return (
    <label
      onDragOver={(e) => {
        if (disabled) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const file = e.dataTransfer.files?.[0]
        if (!disabled && file) onFile(file)
      }}
      className={`flex flex-col items-center gap-3 rounded-xl px-6 py-4 text-center ring-1 ring-inset transition duration-100 ease-linear has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-500 ${
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      } ${
        dragging
          ? 'bg-brand-25 ring-2 ring-brand-500 dark:bg-brand-500/10'
          : 'bg-white ring-gray-200 hover:bg-gray-50 dark:bg-zinc-900 dark:ring-zinc-700 dark:hover:bg-zinc-800'
      }`}
    >
      <span className="flex size-10 items-center justify-center rounded-lg bg-white shadow-xs-skeuomorphic ring-1 ring-inset ring-gray-200 dark:bg-zinc-800 dark:ring-zinc-700">
        {uploading ? (
          <Loader2 aria-hidden="true" className="size-5 animate-spin text-gray-600 motion-reduce:animate-none dark:text-zinc-300" />
        ) : (
          <UploadCloud aria-hidden="true" className="size-5 text-gray-600 dark:text-zinc-300" />
        )}
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-sm text-gray-600 dark:text-zinc-400">
          {uploading ? (
            '업로드 중...'
          ) : (
            <>
              <span className="font-semibold text-brand-700 dark:text-brand-300">눌러서 업로드</span>
              하거나 파일을 끌어다 놓으세요
            </>
          )}
        </span>
        <span className="inline-flex items-center justify-center gap-1 text-xs text-gray-500 dark:text-zinc-400">
          <FileSpreadsheet aria-hidden="true" className="size-3.5" />
          엑셀 파일(.xlsx)만
        </span>
      </span>
      <input
        type="file"
        accept=".xlsx"
        aria-label={label}
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
        className="sr-only"
      />
    </label>
  )
}
