'use client'

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, useSyncExternalStore } from 'react'
import { supabase } from './lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { setNavigationGuard } from './lib/navGuard'
import Calendar from 'react-calendar'
import 'react-calendar/dist/Calendar.css'
import dayjs from 'dayjs'
// isoWeek 플러그인은 lib/dates가 한 번만 등록한다. side-effect import로 이 파일에서도 적용된다.
import './lib/dates'
import {
  isHoliday as isHolidayShared,
  isPublicHoliday,
  fetchSubstituteHolidays,
} from './lib/holidays'
import { calcWorkHours, sumWorkHours, formatHours } from './lib/workTime'
import WorkMattersEditor, {
  MatterEntry,
  WorkCategory,
  emptyMatterEntry,
  matterHoursMissing,
  billingDetailMissing,
  matterHoursId,
  matterPlaceId,
} from './components/worklog/WorkMattersEditor'
import { recordMatterUsage } from './lib/matterHistory'
import ConfirmDialog from './components/ui/ConfirmDialog'
import { VACATION_TYPE_LABEL } from './lib/labels'
import type { ApprovalStatus, VacationType } from './lib/types'
import Button, { ICON_BUTTON_CLASS, MINI_BUTTON_CLASS, MINI_BUTTON_OFF, MINI_BUTTON_ON } from './components/ui/Button'
import { FIELD_CLASS, FIELD_LABEL_CLASS, FIELD_SKIN } from './components/ui/field'

const FIELD_ERROR_CLASS = 'mt-1 text-sm break-keep text-red-600 dark:text-red-400'

/** 근무 입력 폼의 값 묶음. 불러온 값과 지금 값을 비교해 "저장하지 않은 변경"을 찾는 데 쓴다. */
type WorkForm = {
  startTime: string
  endTime: string
  breakMinutes: string
  memo: string
  isNextDay: boolean
  matters: MatterEntry[]
}
const emptyWorkForm = (): WorkForm => ({
  startTime: '',
  endTime: '',
  breakMinutes: '60',
  memo: '',
  isNextDay: false,
  matters: [emptyMatterEntry()],
})
// 안건 key는 매번 새로 만들어지므로 비교에서 뺀다
const workFormKey = (f: WorkForm) =>
  JSON.stringify([
    f.startTime,
    f.endTime,
    f.breakMinutes,
    f.memo,
    f.isNextDay,
    f.matters.map((m) => [m.category, m.hours, m.matter]),
  ])
import VacationStatusCard from './components/vacation/VacationStatusCard'
import TimeSelect from './components/worklog/TimeSelect'
import DaySummary from './components/worklog/DaySummary'
import Badge from './components/ui/Badge'
import { Pencil, Trash2, Check, X, ChevronLeft, ChevronRight, ChevronDown, Loader2, Info, CircleHelp } from 'lucide-react'
import { PANEL_CLASS } from './components/ui/Card'

/** 받침에 맞춰 "로/으로"를 붙인다 (ㄹ 받침은 "로"): 연차로, 특휴/대휴로 */
function withRo(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  const jong = code >= 0 && code <= 11171 ? code % 28 : 0
  return word + (jong === 0 || jong === 8 ? '로' : '으로')
}

// 근태 표시 칩 — Untitled UI 토글 버튼 모양. 꺼짐은 흰 바탕 + 회색 테두리, 켜짐은 상태색 tint 바탕 + 같은 계열
// 테두리 + 체크. 진한 채움은 저장 버튼 하나만 쓰므로 칩은 켜져도 옅게 둔다.
const CHIP_BASE =
  'min-h-11 lg:min-h-9 py-2 px-1 rounded-lg text-xs sm:text-sm lg:text-xs font-semibold whitespace-nowrap ring-1 ring-inset ' +
  'shadow-xs transition duration-100 ease-linear enabled:active:scale-[0.97] flex items-center justify-center gap-1 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500'
const CHIP_IDLE =
  'bg-white ring-gray-300 hover:bg-gray-50 dark:bg-zinc-900 dark:ring-zinc-700 dark:hover:bg-zinc-800'
const CHIP_DISABLED =
  'bg-gray-50 text-gray-500 ring-gray-200 shadow-none cursor-not-allowed dark:bg-zinc-800 dark:text-zinc-500 dark:ring-zinc-700'

// 바뀌지 않는 브라우저 값(플랫폼)을 읽을 때 쓰는 빈 구독
const noopSubscribe = () => () => {}
// PC(lg 이상) 여부. 휴가 현황 카드를 PC는 왼쪽 열, 모바일은 입력 카드 아래에 한 번만 그리려고 쓴다.
const DESKTOP_QUERY = '(min-width: 1024px)'
const subscribeDesktop = (onChange: () => void) => {
  const mq = window.matchMedia(DESKTOP_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

// 이동 확인창 문구의 목적지 이름. 메뉴 이동도 "다른 화면" 대신 어디로 가는지 밝힌다.
const LEAVE_DESTINATIONS: [prefix: string, label: string][] = [
  ['/approval', '결재 화면으로'],
  ['/settlement', '출장 정산으로'],
  ['/dashboard', '대시보드로'],
  ['/report', '리포트로'],
  ['/team', '내 소속으로'],
  ['/org', '조직 관리로'],
  ['/mypage', '마이페이지로'],
  ['/admin', '회원 관리로'],
]
function leaveDestination(href: string | null) {
  if (href === '/login') return '로그아웃하면'
  const hit = LEAVE_DESTINATIONS.find(([prefix]) => href?.startsWith(prefix))
  return `${hit ? hit[1] : '다른 화면으로'} 옮기면`
}

/**
 * 저장 실패를 원인별로 알린다. 원인과 상관없이 "잠시 후 다시"라고 하면, 로그인이 만료된 경우 계속 눌러도 실패한다.
 * 입력은 그대로 남아 있다는 안내는 공통으로 붙인다.
 */
function describeSaveError(error: unknown, lead: string, opts: { keepsInput?: boolean } = {}) {
  // 근무 입력 저장은 폼이 남아 있음을 함께 알리고, 칩처럼 입력할 내용이 없는 곳은 그 문장을 뺀다
  const keepsInput = opts.keepsInput ?? true
  const keep = keepsInput ? ' 입력한 내용은 그대로 있어요.' : ''
  const again = keepsInput ? '저장해 주세요.' : '눌러 주세요.'
  const e = (error ?? {}) as { message?: string; code?: string; status?: number }
  const msg = `${e.message ?? ''} ${e.code ?? ''}`
  if (/JWT|PGRST30[0-9]|401|session|not authenticated/i.test(msg) || e.status === 401)
    return `${lead} 로그인이 만료됐어요. 새 창에서 다시 로그인한 뒤 ${again}${keep}`
  // 브라우저가 오프라인이라고 알려 주면 오류 문구와 상관없이 연결 문제로 안내한다
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  if (offline || /fetch|network|Failed to fetch|timeout/i.test(msg))
    return `${lead} 인터넷 연결을 확인한 뒤 다시 ${again}${keep}`
  if (/permission|policy|42501|403/i.test(msg) || e.status === 403)
    return `${lead} 이 기록을 저장할 권한이 없어요. 관리자에게 문의해 주세요.${keep}`
  // 위 원인이 아니면 서버 쪽 일시 오류로 본다. 원인을 모른다고 뭉뚱그리지 않고 다시 시도하면 되는 상황임을 알린다.
  return `${lead} 서버에서 일시적인 문제가 생겼어요.${keep} 잠시 후 다시 ${again}`
}

export default function Home() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [selectedDate, setSelectedDate] = useState<Date>(new Date())
  // 달력에 보이는 달. 선택한 날짜와 따로 둬서, 다른 달을 넘겨 보기만 해도 입력 중인 날짜가 바뀌지 않게 한다.
  const [viewedMonth, setViewedMonth] = useState<Date>(() => dayjs().startOf('month').toDate())
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [breakMinutes, setBreakMinutes] = useState('60')
  const [memo, setMemo] = useState('')
  const [matters, setMatters] = useState<MatterEntry[]>([emptyMatterEntry()])
  const [loading, setLoading] = useState(false)
  type ToastAction = { label: string; onClick: () => void }
  const [toast, setToast] = useState<{
    type: 'success' | 'error'
    text: string
    id: number
    action?: ToastAction
  } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const toastSeq = useRef(0)
  const showToast = (type: 'success' | 'error', text: string, action?: ToastAction) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ type, text, id: ++toastSeq.current, action })
    // 되돌리기·다시 시도가 있는 알림은 읽고 누를 시간이 필요해서 10초, 오류는 6초, 단순 완료는 2초 둔다
    toastTimer.current = setTimeout(() => setToast(null), action ? 10000 : type === 'error' ? 6000 : 2000)
  }
  const pauseToast = () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }
  const resumeToast = () => {
    pauseToast()
    toastTimer.current = setTimeout(() => setToast(null), 4000)
  }
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    },
    []
  )
  const [weeklyLogs, setWeeklyLogs] = useState<any[]>([])
  // 주간 목록의 "기록 없음" 판정용 휴가. 주가 두 달에 걸치면 달력의 월간 휴가만으로는 빠지는 날이 생긴다.
  const [weeklyVacations, setWeeklyVacations] = useState<{ date: string; type: string }[]>([])
  const [vacation, setVacation] = useState<string | null>(null)
  const [vacationLoading, setVacationLoading] = useState(false)
  const [isLocked, setIsLocked] = useState(false)
  const [monthlyLogs, setMonthlyLogs] = useState<any[]>([])
  const [isRemote, setIsRemote] = useState(false)
  const [remoteLoading, setRemoteLoading] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [monthlyVacations, setMonthlyVacations] = useState<any[]>([])
  const [monthlyRemoteWorks, setMonthlyRemoteWorks] = useState<any[]>([])
  const [isNextDay, setIsNextDay] = useState(false)
  const [substituteHolidays, setSubstituteHolidays] = useState<string[]>([])
  const [viewedWeek, setViewedWeek] = useState<Date>(new Date())
  // 주간 목록에서 기록 없는 날이 많으면 한 줄로 묶는다. 펼치면 하나씩 보인다.
  const [showEmptyRows, setShowEmptyRows] = useState(false)
  // 근태 표시 규칙 도움말(칩 표시와 결재·휴가 일수의 관계)을 펼쳤는지
  const [chipHelpOpen, setChipHelpOpen] = useState(false)
  const [monthPickerOpen, setMonthPickerOpen] = useState(false)
  // 이 날짜에 저장된 근무기록이 있는가 (수정 취소, 연차 확인창에 쓴다)
  const [hasSavedLog, setHasSavedLog] = useState(false)
  // 날짜 데이터를 불러오지 못한 상태. "기록 없음"과 구분해서 잘못된 값으로 덮어쓰지 않게 저장을 막는다.
  const [dayLoadError, setDayLoadError] = useState(false)
  // 저장이 안건 검증에서 막힌 뒤에만 빠진 칸을 표시한다 (입력 도중에는 빨간 표시를 띄우지 않는다)
  const [showMatterErrors, setShowMatterErrors] = useState(false)
  // 출퇴근·휴게시간도 같은 방식: 저장이 막힌 뒤부터 칸 아래에 오류를 표시한다
  const [showTimeErrors, setShowTimeErrors] = useState(false)
  // 저장 실패 문구. 토스트는 몇 초 뒤 사라지고 모바일에서는 저장 버튼을 가리므로, 저장 버튼 위에 남긴다.
  const [saveError, setSaveError] = useState<string | null>(null)
  // 연차/특휴는 저장된 근무기록·원격근무를 지우므로, 지울 것이 있으면 먼저 확인받는다.
  const [pendingVacation, setPendingVacation] = useState<VacationType | null>(null)
  // 기록 없는 날 폼을 직전 기록으로 채웠다면 그 기록의 날짜. 저장 전 초안임을 알리는 데 쓴다.
  const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null)
  // 마지막으로 불러오거나 저장한 폼 값. 지금 값과 다르면 저장하지 않은 변경이 있는 것이다.
  // 그날 기록을 처음 불러오기 전에는 null. 비교할 기준이 없으니 "저장 안 한 변경"으로 보지 않는다
  // (빈 문자열로 시작하면 첫 로딩 동안 빈 폼이 변경으로 판정돼 배지·이동 확인창이 잘못 떴다).
  const [cleanFormKey, setCleanFormKey] = useState<string | null>(null)
  // 칩 되돌리기·실패처럼 휴가·원격 상태가 서버와 어긋났을 수 있을 때, 지금 보고 있는 날짜·달을
  // 다시 맞추게 하는 신호. 그사이 다른 날짜로 옮겼을 수 있어 핸들러가 아니라 effect에서 처리한다.
  const [chipSyncTick, setChipSyncTick] = useState(0)
  // 처리 중인 칩(휴가 종류 또는 'remote'). 누른 칩에만 도는 아이콘을 보여 준다.
  const [busyChip, setBusyChip] = useState<string | null>(null)
  // 저장하지 않은 변경이 있을 때 다른 날짜로 가려 하면, 확인을 받을 때까지 이동을 보류한다.
  // 저장하지 않은 변경이 있을 때 이 화면의 링크(출장 정산)로 나가려 하면 확인을 받는다
  const [pendingLeave, setPendingLeave] = useState<string | null>(null)
  // 메뉴 이동·로그아웃처럼 가드를 거쳐 온 경우, 확인 뒤 실행할 실제 동작(없으면 pendingLeave로 이동)
  const pendingProceed = useRef<(() => void) | null>(null)
  const [pendingNav, setPendingNav] = useState<{ date: Date; reveal: boolean; focusTile: boolean } | null>(
    null
  )
  // 날짜를 빠르게 바꿀 때 늦게 도착한 이전 날짜의 응답을 버리기 위한 요청 번호
  const dayRequest = useRef(0)
  // 날짜 데이터를 불러오는 중. 화면은 아직 이전 날짜의 값이라, 이때 칩·수정·삭제·저장을 누르면
  // 이전 날짜의 상태(저장 기록 유무 등)로 새 날짜를 처리하게 된다. 입력 카드를 잠그고 흐리게 보인다.
  const [dayLoading, setDayLoading] = useState(false)
  const calendarRef = useRef<HTMLDivElement>(null)
  // 기록 없는 날 미리 채울 "직전 저장 기록". 저장·삭제할 때만 바뀌므로 세션 동안 기억해 두고,
  // 날짜를 누를 때마다 다시 조회하지 않는다. 저장·삭제·연차 처리 때 비운다.
  const prefillCache = useRef<{ log: any; matters: MatterEntry[] | null } | null>(null)

  useEffect(() => {
    const getUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) router.push('/login')
      else setUser(user)
    }
    getUser()
    loadSubstituteHolidays()
  }, [])

  // 날짜를 누를 때마다 같은 달·같은 주의 데이터를 다시 받지 않도록, 달력 표시용 월간 데이터는 달이 바뀔 때만,
  // 주간 합계는 주가 바뀔 때만 불러온다. (예전에는 날짜 클릭 한 번에 8~10건의 요청이 나갔다)
  const monthKey = dayjs(viewedMonth).format('YYYY-MM')
  const weekKey = dayjs(viewedWeek).startOf('isoWeek').format('YYYY-MM-DD')

  useEffect(() => {
    if (user) {
      fetchMonthlyLogs()
      fetchMonthlyVacations()
      fetchMonthlyRemoteWorks()
    }
  }, [user, monthKey])

  useEffect(() => {
    if (user) loadDay(selectedDate)
  }, [user, selectedDate])

  useEffect(() => {
    if (user) fetchWeeklyLogs()
  }, [user, weekKey])

  // 월 선택 팝오버를 닫으면 포커스를 "YYYY년 M월" 버튼으로 돌려 준다(안의 select가 사라지면 포커스가 body로 떨어진다)
  const monthPickerTriggerRef = useRef<HTMLButtonElement>(null)
  const closeMonthPicker = () => {
    setMonthPickerOpen(false)
    requestAnimationFrame(() => monthPickerTriggerRef.current?.focus())
  }
  // 월 선택 팝오버는 Esc로 닫는다
  useEffect(() => {
    if (!monthPickerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMonthPicker()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [monthPickerOpen])

  // 달력 날짜 칸 42개가 모두 탭 정지라 입력 폼까지 너무 멀다. 선택한 칸만 탭으로 들어가고
  // 나머지는 방향키로 옮긴다(롤빙 tabindex). react-calendar가 칸에 tabIndex를 주지 않아 DOM에서 정한다.
  useEffect(() => {
    const root = calendarRef.current
    if (!root) return
    const tiles = [...root.querySelectorAll<HTMLButtonElement>('.react-calendar__month-view__days__day')]
    // 선택한 날짜가 보고 있는 달 밖이면 그 달의 첫날을 탭 정지로 둔다 (달력이 탭으로 닿지 않는 일이 없게)
    const entry =
      tiles.find((t) => t.classList.contains('react-calendar__tile--active')) ??
      tiles.find((t) => !t.classList.contains('react-calendar__month-view__days__day--neighboringMonth'))
    tiles.forEach((tile) => {
      tile.tabIndex = tile === entry ? 0 : -1
    })
  })

  // 날짜를 클릭하면 보고 있는 주간도 그 날짜의 주로 동기화
  useEffect(() => {
    setViewedWeek(selectedDate)
  }, [selectedDate])

  // 주간 목록·달력 칠하기 조회가 실패하면 빈 값을 "기록 없음"으로 보여 주지 않고 실패를 알린다
  const [weeklyError, setWeeklyError] = useState(false)
  const [monthlyError, setMonthlyError] = useState({ logs: false, vacations: false, remote: false })
  const calendarError = monthlyError.logs || monthlyError.vacations || monthlyError.remote

  const fetchWeeklyLogs = async () => {
    const startOfWeek = dayjs(viewedWeek).startOf('isoWeek').format('YYYY-MM-DD')
    const endOfWeek = dayjs(viewedWeek).endOf('isoWeek').format('YYYY-MM-DD')

    const [{ data, error }, { data: vacs, error: vacsError }] = await Promise.all([
      supabase
        .from('work_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('date', startOfWeek)
        .lte('date', endOfWeek)
        .order('date', { ascending: true }),
      supabase
        .from('vacations')
        .select('date, type')
        .eq('user_id', user.id)
        .gte('date', startOfWeek)
        .lte('date', endOfWeek),
    ])

    setWeeklyError(!!(error || vacsError))
    if (data) setWeeklyLogs(data)
    if (vacs) setWeeklyVacations(vacs)
  }
  const fetchMonthlyLogs = async () => {
    const startOfMonth = dayjs(viewedMonth).startOf('month').format('YYYY-MM-DD')
    const endOfMonth = dayjs(viewedMonth).endOf('month').format('YYYY-MM-DD')

    const { data, error } = await supabase
      .from('work_logs')
      .select('date')
      .eq('user_id', user.id)
      .gte('date', startOfMonth)
      .lte('date', endOfMonth)

    setMonthlyError((prev) => ({ ...prev, logs: !!error }))
    if (data) setMonthlyLogs(data)
  }

  const fetchMonthlyVacations = async () => {
    const startOfMonth = dayjs(viewedMonth).startOf('month').format('YYYY-MM-DD')
    const endOfMonth = dayjs(viewedMonth).endOf('month').format('YYYY-MM-DD')
    const { data, error } = await supabase
      .from('vacations')
      .select('date, type')
      .eq('user_id', user.id)
      .gte('date', startOfMonth)
      .lte('date', endOfMonth)
    setMonthlyError((prev) => ({ ...prev, vacations: !!error }))
    if (data) setMonthlyVacations(data)
  }

  const fetchMonthlyRemoteWorks = async () => {
    const startOfMonth = dayjs(viewedMonth).startOf('month').format('YYYY-MM-DD')
    const endOfMonth = dayjs(viewedMonth).endOf('month').format('YYYY-MM-DD')
    const { data, error } = await supabase
      .from('remote_works')
      .select('date')
      .eq('user_id', user.id)
      .gte('date', startOfMonth)
      .lte('date', endOfMonth)

    setMonthlyError((prev) => ({ ...prev, remote: !!error }))
    if (data) setMonthlyRemoteWorks(data)
  }

  const loadSubstituteHolidays = async () => {
    setSubstituteHolidays(await fetchSubstituteHolidays())
  }

  const fetchMattersFor = async (workLogId: string): Promise<MatterEntry[]> => {
    const { data } = await supabase
      .from('work_log_matters')
      .select('*')
      .eq('work_log_id', workLogId)
      .order('sort_order', { ascending: true })

    if (!data || data.length === 0) return [emptyMatterEntry()]
    return data.map((m: any) => ({
      key: m.id,
      category: m.category as WorkCategory,
      hours: String(m.hours),
      matter: {
        place: m.matter_place || '',
        division: m.matter_division || '',
        content: m.matter_content || '',
        costCode: m.matter_cost_code || '',
      },
    }))
  }

  /**
   * 선택한 날짜의 근무기록·휴가·원격근무를 함께 불러온다.
   * - 날짜를 빠르게 바꾸면 이전 요청의 응답이 늦게 도착할 수 있어, 마지막 요청의 응답만 화면에 반영한다.
   * - 불러오기 실패는 "기록 없음"으로 취급하지 않는다. 그렇게 하면 직전 기록이 미리 채워진 채
   *   잠금이 풀려서, 그대로 저장하면 실제 기록을 덮어쓴다.
   */
  const loadDay = async (date: Date) => {
    const req = ++dayRequest.current
    const isStale = () => req !== dayRequest.current
    const dateStr = dayjs(date).format('YYYY-MM-DD')
    setDayLoading(true)
    setDayLoadError(false)
    setShowMatterErrors(false)
    setShowTimeErrors(false)
    setSaveError(null)

    const [logRes, vacRes, remoteRes] = await Promise.all([
      supabase.from('work_logs').select('*').eq('user_id', user.id).eq('date', dateStr).maybeSingle(),
      supabase.from('vacations').select('type').eq('user_id', user.id).eq('date', dateStr).maybeSingle(),
      supabase.from('remote_works').select('id').eq('user_id', user.id).eq('date', dateStr).maybeSingle(),
    ])
    if (isStale()) return
    if (logRes.error || vacRes.error || remoteRes.error) {
      console.error('근무기록 불러오기 실패', logRes.error || vacRes.error || remoteRes.error)
      setDayLoadError(true)
      // 이전 날짜의 휴가·원격 상태가 남아 있으면 칩이 틀린 상태를 보여 준다
      setVacation(null)
      setIsRemote(false)
      setHasSavedLog(false)
      setIsLocked(true)
      setDayLoading(false)
      return
    }
    setVacation(vacRes.data?.type || null)
    setIsRemote(!!remoteRes.data)
    await applyDayLog(logRes.data, date, isStale)
    if (!isStale()) setDayLoading(false)
  }

  /** 기록 없는 날 미리 채울 직전 저장 기록과 그 안건 */
  const fetchPrefillSource = async () => {
    let lastLog = null
    const { data: lastByCreated, error: createdErr } = await supabase
      .from('work_logs')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!createdErr && lastByCreated) {
      lastLog = lastByCreated
    } else {
      // created_at 컬럼이 없는 경우 날짜 기준으로 폴백
      const { data: lastByDate } = await supabase
        .from('work_logs')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false })
        .limit(1)
        .maybeSingle()
      lastLog = lastByDate
    }
    return { log: lastLog, matters: lastLog ? await fetchMattersFor(lastLog.id) : null }
  }

  /** 폼에 값을 넣고, 그 값을 "변경 없음" 기준으로 삼는다 */
  const setWorkForm = (f: WorkForm) => {
    setStartTime(f.startTime)
    setEndTime(f.endTime)
    setBreakMinutes(f.breakMinutes)
    setMemo(f.memo)
    setIsNextDay(f.isNextDay)
    setMatters(f.matters)
    setCleanFormKey(workFormKey(f))
  }

  /** 폼을 빈 입력으로 되돌린다 (기록 없음·삭제·연차 처리·미리 채운 값 비우기) */
  const clearWorkForm = () => {
    setWorkForm(emptyWorkForm())
    setPrefilledFrom(null)
  }

  const applyDayLog = async (data: any, date: Date, isStale: () => boolean) => {
    if (data) {
      const loadedMatters = await fetchMattersFor(data.id)
      if (isStale()) return
      setWorkForm({
        startTime: data.start_time.slice(0, 5),
        endTime: data.end_time.slice(0, 5),
        breakMinutes: String(data.break_minutes),
        memo: data.memo || '',
        isNextDay: data.is_next_day || false,
        matters: loadedMatters,
      })
      setPrefilledFrom(null)
      setHasSavedLog(true)
      setIsLocked(true)
      return
    }

    // 주말·공휴일·미래 날짜는 미리 채우지 않는다. 평일 기록이 그대로 들어가면 휴일근무(결재가 필요한
    // 별도 근무)나 아직 오지 않은 날의 근무를 확인 없이 저장하기 쉽다.
    if (isHoliday(date) || dayjs(date).isAfter(dayjs(), 'day')) {
      clearWorkForm()
      setHasSavedLog(false)
      setIsLocked(false)
      return
    }

    // 기록이 없으면 가장 최근에 "저장"한 기록을 기본값으로 채워줌
    if (!prefillCache.current) prefillCache.current = await fetchPrefillSource()
    // 안건 세부 내용은 이어서 쓰되, key/시간은 새 항목으로 취급(그대로 저장 안 되게)
    const { log: lastLog, matters: carried } = prefillCache.current
    if (isStale()) return
    if (lastLog && carried) {
      setWorkForm({
        startTime: lastLog.start_time.slice(0, 5),
        endTime: lastLog.end_time.slice(0, 5),
        breakMinutes: String(lastLog.break_minutes),
        // 메모는 그날만의 내용이라 이어 쓰지 않는다
        memo: '',
        isNextDay: lastLog.is_next_day || false,
        matters: carried.map((m) => ({ ...m, key: Math.random().toString(36).slice(2) })),
      })
      setPrefilledFrom(lastLog.date)
    } else {
      clearWorkForm()
    }
    setHasSavedLog(false)
    setIsLocked(false)
  }

  const isAnnualVacation = vacation === 'annual' || vacation === 'special'

  // 확인창에서 이동을 고르면: 미뤄 둔 날짜 이동, 가드가 넘긴 동작(메뉴·로그아웃), 화면 안 링크 순으로 실행
  const proceedPendingLeave = () => {
    const nav = pendingNav
    const href = pendingLeave
    const proceed = pendingProceed.current
    setPendingNav(null)
    setPendingLeave(null)
    pendingProceed.current = null
    if (nav) commitNav(nav)
    else if (proceed) proceed()
    else if (href) router.push(href)
  }

  // 저장하지 않은 변경이 있을 때 이 화면의 링크로 나가려 하면 확인을 먼저 받는다
  const guardLeave = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isFormDirty) return
    e.preventDefault()
    setPendingLeave(e.currentTarget.getAttribute('href'))
  }

  /**
   * 휴가·원격 칩 상태만 서버 값으로 다시 맞춘다. 작성 중인 근무 입력은 건드리지 않는다.
   * (예전에는 loadDay로 그날을 통째로 다시 불러와, 칩이 실패하면 작성 중이던 입력이 사라졌다)
   */
  const refreshChipState = async (date: Date) => {
    const req = dayRequest.current
    const dateStr = dayjs(date).format('YYYY-MM-DD')
    const [vacRes, remoteRes] = await Promise.all([
      supabase.from('vacations').select('type').eq('user_id', user.id).eq('date', dateStr).maybeSingle(),
      supabase.from('remote_works').select('id').eq('user_id', user.id).eq('date', dateStr).maybeSingle(),
    ])
    // 그사이 다른 날짜로 옮겼으면 그 날짜의 상태를 덮지 않는다
    if (req !== dayRequest.current || vacRes.error || remoteRes.error) return
    setVacation(vacRes.data?.type || null)
    setIsRemote(!!remoteRes.data)
  }

  // 쓰기에 실패하면 화면을 성공처럼 바꾸지 않고, 서버 상태로 다시 맞춘 뒤 알린다.
  // retry가 있으면 알림에 "다시 시도"를 붙인다.
  // 칩 실패도 근무 저장처럼 원인(로그인 만료·연결·권한·서버)을 나눠 알린다. 원인에 따라 "다시 시도"가 소용없을 수 있다.
  const resyncAfterError = (lead: string, error: unknown, retry?: () => void) => {
    const message = describeSaveError(error, lead, { keepsInput: false })
    showToast('error', message, retry ? { label: '다시 시도', onClick: retry } : undefined)
    setChipSyncTick((t) => t + 1)
  }

  /**
   * 휴가·원격 칩을 누르기 전 상태로 되돌린다. 칩은 누르는 즉시 기록되므로 잘못 누른 경우를 위한 것.
   * 연차·특휴로 지워진 근무기록은 되살리지 않는다(지울 기록이 있으면 누르기 전에 이미 확인창을 거친다).
   */
  const undoChip = async (
    dateStr: string,
    prev: { vacation?: string | null; isRemote?: boolean }
  ) => {
    setToast(null)
    const ops = []
    if (prev.vacation !== undefined) {
      ops.push(
        prev.vacation
          ? supabase
              .from('vacations')
              .upsert({ user_id: user.id, date: dateStr, type: prev.vacation }, { onConflict: 'user_id,date' })
          : supabase.from('vacations').delete().eq('user_id', user.id).eq('date', dateStr)
      )
    }
    if (prev.isRemote !== undefined) {
      ops.push(
        prev.isRemote
          ? supabase
              .from('remote_works')
              .upsert({ user_id: user.id, date: dateStr }, { onConflict: 'user_id,date' })
          : supabase.from('remote_works').delete().eq('user_id', user.id).eq('date', dateStr)
      )
    }
    const results = await Promise.all(ops)
    const failed = results.find((r) => r.error)
    if (failed) console.error('되돌리기 실패', failed.error)
    showToast(failed ? 'error' : 'success', failed ? '되돌리지 못했어요. 잠시 후 다시 시도해 주세요.' : '되돌렸어요.')
    // 그사이 다른 날짜로 옮겼을 수 있으니, 지금 보고 있는 날짜·달을 기준으로 다시 맞춘다
    setChipSyncTick((t) => t + 1)
  }

  // "다시 시도"는 실패한 날짜를 보고 있을 때만 실행한다. 다른 날짜로 옮겼다면 그 날짜에 잘못 기록하지 않게 알린다.
  const selectedDateRef = useRef(selectedDate)
  useEffect(() => {
    selectedDateRef.current = selectedDate
  }, [selectedDate])
  const retryOnSameDate = (dateStr: string, run: () => void) => () => {
    if (dayjs(selectedDateRef.current).format('YYYY-MM-DD') !== dateStr) {
      showToast('error', `${dayjs(dateStr).format('M월 D일')}로 돌아가서 다시 눌러 주세요.`)
      return
    }
    run()
  }

  const handleRemote = async () => {
    if (isAnnualVacation || dayLoadError || dayLoading) return
    setRemoteLoading(true)
    setBusyChip('remote')
    const dateStr = dayjs(selectedDate).format('YYYY-MM-DD')
    const { error } = isRemote
      ? await supabase.from('remote_works').delete().eq('user_id', user.id).eq('date', dateStr)
      : await supabase
          .from('remote_works')
          .upsert({ user_id: user.id, date: dateStr }, { onConflict: 'user_id,date' })
    setRemoteLoading(false)
    setBusyChip(null)
    if (error) {
      console.error('원격근무 저장 실패', error)
      resyncAfterError('원격근무를 저장하지 못했어요.', error, retryOnSameDate(dateStr, handleRemote))
      return
    }
    const prevRemote = isRemote
    showToast('success', isRemote ? '원격근무를 취소했어요.' : '원격근무로 등록했어요.', {
      label: '되돌리기',
      onClick: () => undoChip(dateStr, { isRemote: prevRemote }),
    })
    setIsRemote(!isRemote)
    fetchMonthlyRemoteWorks()
  }

  /** 칩을 눌렀을 때: 연차/특휴로 바꾸면서 지워질 기록이 있으면 확인창을 먼저 띄운다. */
  const requestVacation = (type: VacationType) => {
    // 그날 기록을 모르는 상태에서는 확인창 없이 기록을 지울 수 있으므로 막는다
    if (dayLoadError || dayLoading) return
    // 휴일에는 휴가를 새로 표시하지 않는다(휴가 일수가 잘못 차감된다). 이미 있는 표시는 취소할 수 있다.
    if (isHoliday(selectedDate) && vacation !== type) return
    const removesWork = (type === 'annual' || type === 'special') && vacation !== type
    if (removesWork && (hasSavedLog || isRemote)) setPendingVacation(type)
    else handleVacation(type)
  }

  const handleVacation = async (type: VacationType) => {
    const label = VACATION_TYPE_LABEL[type]
    const dateStr = dayjs(selectedDate).format('YYYY-MM-DD')
    // 되돌리기용: 누르기 전 휴가 상태. 원격근무는 연차·특휴로 바꾸며 함께 지울 때만 되살린다.
    const removesRemote = (type === 'annual' || type === 'special') && vacation !== type && isRemote
    // 되돌리기는 휴가·원격만 되살린다. 지운 근무기록은 돌아오지 않으므로 알림에서 미리 밝힌다.
    const removesLog = (type === 'annual' || type === 'special') && vacation !== type && hasSavedLog
    const prev = { vacation, isRemote: removesRemote ? true : undefined }
    const undo = { label: '되돌리기', onClick: () => undoChip(dateStr, prev) }
    setVacationLoading(true)
    setBusyChip(type)
    try {
      if (vacation === type) {
        // 같은 버튼 누르면 취소
        const { error } = await supabase
          .from('vacations')
          .delete()
          .eq('user_id', user.id)
          .eq('date', dateStr)
        if (error) throw error
        setVacation(null)
        showToast('success', `${label} 등록을 취소했어요.`, undo)
        fetchMonthlyVacations()
        fetchWeeklyLogs()
        return
      }

      const { error } = await supabase
        .from('vacations')
        .upsert({ user_id: user.id, date: dateStr, type }, { onConflict: 'user_id,date' })
      if (error) throw error
      setVacation(type)

      // 연차/특휴일에는 근무 기록을 남길 수 없도록 기존 기록도 함께 지운다.
      if (type === 'annual' || type === 'special') {
        const { error: logError } = await supabase
          .from('work_logs')
          .delete()
          .eq('user_id', user.id)
          .eq('date', dateStr)
        if (logError) throw logError
        clearWorkForm()
        setHasSavedLog(false)
        prefillCache.current = null
        setIsLocked(false)
        fetchWeeklyLogs()
        fetchMonthlyLogs()

        // 연차/특휴일에는 원격근무도 함께 둘 수 없으므로 이미 선택돼 있었다면 해제한다.
        if (isRemote) {
          const { error: remoteError } = await supabase
            .from('remote_works')
            .delete()
            .eq('user_id', user.id)
            .eq('date', dateStr)
          if (remoteError) throw remoteError
          setIsRemote(false)
          fetchMonthlyRemoteWorks()
        }
      }
      showToast(
        'success',
        `${dayjs(selectedDate).format('M월 D일')} ${withRo(label)} 등록했어요.${
          removesLog ? ' 지운 근무기록은 되돌릴 수 없어요.' : ''
        }`,
        undo
      )
      fetchMonthlyVacations()
      fetchWeeklyLogs()
    } catch (error) {
      console.error('휴가 저장 실패', error)
      resyncAfterError(
        `${label}를 저장하지 못했어요.`,
        error,
        retryOnSameDate(dateStr, () => handleVacation(type))
      )
    } finally {
      setVacationLoading(false)
      setBusyChip(null)
    }
  }

  const workInputDisabled = isLocked || isAnnualVacation || dayLoadError
  // 저장된 기록은 폼 대신 읽기 전용 요약으로 보여준다 (수정을 누르면 폼으로)
  const showSummary = isLocked && hasSavedLog && !dayLoadError && !isAnnualVacation
  const isFormDirty =
    cleanFormKey !== null &&
    !workInputDisabled &&
    workFormKey({ startTime, endTime, breakMinutes, memo, isNextDay, matters }) !== cleanFormKey

  // 새로고침·탭 닫기·주소 이동 때도 저장하지 않은 입력을 잃지 않게 브라우저 확인을 띄운다
  useEffect(() => {
    if (!isFormDirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isFormDirty])

  // 사이드바·하단 탭·메뉴 서랍·알림으로 나갈 때도 같은 확인창을 거치게 한다 (앱 안 이동에는 beforeunload가 안 뜬다)
  useEffect(() => {
    if (!isFormDirty) return
    setNavigationGuard((href, proceed) => {
      pendingProceed.current = proceed
      setPendingLeave(href)
      return true
    })
    return () => setNavigationGuard(null)
  }, [isFormDirty])

  // 모바일 저장 바는 입력 영역이 충분히 올라왔을 때만 화면 아래에 붙인다. 카드 윗부분만 보이는 첫 화면에서
  // 붙여 두면 출퇴근 칸을 덮고, 빈 폼에 "저장"부터 보인다. 폼 시작점이 화면 위쪽 45% 안으로 들어오거나
  // 그보다 위로 지나가면 붙인다. (PC는 저장 바가 원래 자리에 있어 영향 없음)
  const formTopRef = useRef<HTMLDivElement>(null)
  // 단축키 힌트에 맞는 키 이름(맥은 ⌘, 그 밖은 Ctrl). 서버 렌더에서는 Ctrl로 두고 브라우저에서 판별한다.
  const isMac = useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent),
    () => false
  )
  // 서버 렌더에서는 모르므로 null(카드를 그리지 않음), 브라우저에서 판별한 뒤 한 곳에만 그린다
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => null
  )
  const [stickSaveBar, setStickSaveBar] = useState(false)
  // 본문의 공수 합계 줄이 저장 바·하단 탭에 가려져 있는지. 가려졌을 때만 바 안에 합계를 한 줄 보여 준다.
  // (합계 줄이 보이는데 바 안에도 나오면 같은 내용이 두 번 보인다)
  const [sumLineHidden, setSumLineHidden] = useState(false)
  // 두 판정 모두 스크롤·크기 변경 때 위치를 직접 잰다. IntersectionObserver는 경계를 넘을 때만 알려 줘서,
  // 맨 아래에서 맨 위로 한 번에 옮기면 알림이 없어 저장 바가 폼 위쪽에 붙은 채 남았다.
  useEffect(() => {
    const formTop = formTopRef.current
    if (!formTop) return
    let frame = 0
    const update = () => {
      frame = 0
      // 폼 시작점이 화면 위쪽 45% 안으로 들어오거나 그보다 위로 지나가면 저장 바를 붙인다
      setStickSaveBar(formTop.getBoundingClientRect().top < window.innerHeight * 0.45)
      // 하단 탭바(88px) + 저장 바(약 72px)보다 아래에 걸치면 가려진 것으로 본다(반쯤 걸친 경우 포함)
      const sum = document.getElementById('matters-sum')
      setSumLineHidden(!!sum && sum.getBoundingClientRect().bottom > window.innerHeight - 160)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    // 안건 추가·청구 세부 펼침처럼 스크롤 없이 폼 높이가 바뀌는 경우도 다시 잰다
    const ro = new ResizeObserver(schedule)
    ro.observe(document.body)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [showSummary, workInputDisabled])

  // 칩 되돌리기·실패 뒤 지금 보고 있는 날짜·달을 다시 맞춘다. 작성 중인 입력이 있으면 칩 상태만,
  // 없으면 그날을 통째로(근무기록이 함께 지워졌을 수 있으므로) 다시 불러온다.
  useEffect(() => {
    if (!chipSyncTick || !user) return
    if (isFormDirty) refreshChipState(selectedDate)
    else loadDay(selectedDate)
    fetchMonthlyLogs()
    fetchMonthlyVacations()
    fetchMonthlyRemoteWorks()
    fetchWeeklyLogs()
  }, [chipSyncTick])

  const calcCurrentTotalHours = () => {
    if (!startTime || !endTime) return 0
    const start = dayjs(`2000-01-01 ${startTime}`)
    const end = dayjs(`2000-01-0${isNextDay ? '2' : '1'} ${endTime}`)
    const diff = end.diff(start, 'minute') - (parseInt(breakMinutes) || 0)
    return Math.round((diff / 60) * 100) / 100
  }

  // 안건이 1개뿐이면 출/퇴근·휴게시간이 바뀔 때 그 안건의 공수를 총 근무시간으로 자동 채운다.
  // 안건이 2개 이상이면 사용자가 나눈 값을 건드리지 않는다.
  const applyTimes = (next: {
    start?: string
    end?: string
    breakMin?: string
    nextDay?: boolean
  }) => {
    const start = next.start ?? startTime
    const end = next.end ?? endTime
    const brk = next.breakMin ?? breakMinutes
    const nextDay = next.nextDay ?? isNextDay
    if (next.start !== undefined) setStartTime(next.start)
    if (next.end !== undefined) setEndTime(next.end)
    if (next.breakMin !== undefined) setBreakMinutes(next.breakMin)
    if (next.nextDay !== undefined) setIsNextDay(next.nextDay)
    if (matters.length !== 1) return
    // 휴게시간이 비었거나 범위를 벗어나면 0분으로 계산해 채우지 않는다(합계가 맞다고 보이는데 저장은 막히는 모순)
    const brkNum = Number(brk)
    if (brk === '' || !Number.isFinite(brkNum) || brkNum < 0 || brkNum > 720) return
    const [sh, sm] = start.split(':')
    const [eh, em] = end.split(':')
    if (!sh || !sm || !eh || !em) return
    const total = calcWorkHours({
      start_time: start,
      end_time: end,
      break_minutes: brkNum,
      is_next_day: nextDay,
    })
    if (total > 0) setMatters([{ ...matters[0], hours: String(total) }])
  }

  // 출퇴근·휴게시간 검증. 저장 검증과 칸 아래 오류 표시가 같은 기준을 쓴다.
  const breakNum = Number(breakMinutes)
  const breakInvalid =
    breakMinutes === '' || !Number.isFinite(breakNum) || breakNum < 0 || breakNum > 720
  const currentTotal = calcCurrentTotalHours()
  const timeRangeError =
    !startTime || !endTime
      ? null
      : currentTotal <= 0
        ? '퇴근이 출근보다 빨라요. 다음 날 퇴근이면 익일을 켜 주세요.'
        : currentTotal > 24
          ? '근무시간이 24시간을 넘어요. 출퇴근 시간과 익일 설정을 확인해 주세요.'
          : null
  const startError = showTimeErrors && !startTime
  const endError = showTimeErrors && (!endTime || !!timeRangeError)
  const breakError = showTimeErrors && breakInvalid

  // 저장이 막히면 토스트 대신 첫 오류 칸으로 포커스를 옮긴다.
  // 모바일에서 토스트가 칸 아래 오류를 가리지 않게, 오류는 칸 옆에만 남긴다.
  const focusField = (id: string) => {
    requestAnimationFrame(() => {
      const el = document.getElementById(id)
      if (!el) return
      el.focus({ preventScroll: true })
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
    })
  }

  // 저장 실패 문구는 저장 버튼 바로 위에 나온다. 위쪽 칸에서 Ctrl+Enter로 저장하면 그 자리가 화면 밖이라
  // 아무 일도 없던 것처럼 보이므로, 문구가 보이게 옮기고 포커스를 준다(스크린리더도 다시 읽는다).
  const revealSaveError = () => {
    requestAnimationFrame(() => {
      const el = document.getElementById('save-error')
      if (!el) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
      el.focus({ preventScroll: true })
    })
  }

  // 저장에 성공하면 true. "저장하고 이동"이 저장 결과를 보고 이동할지 정한다.
  const handleSave = async (): Promise<boolean> => {
    if (dayLoading) return false
    if (isAnnualVacation) {
      showToast('error', '연차인 날은 근무 입력을 저장할 수 없어요.')
      return false
    }
    const firstTimeError = !startTime
      ? 'start-time'
      : !endTime
        ? 'end-time'
        : breakInvalid
          ? 'break-minutes'
          : timeRangeError
            ? 'end-time'
            : null
    if (matters.length === 0) {
      showToast('error', '안건을 1개 이상 추가해 주세요.')
      return false
    }
    // 시간·안건 오류를 한 번에 보여 주고, 포커스만 첫 오류로 옮긴다(예전에는 한 단계씩 나와 저장을 여러 번 눌러야 했다).
    // 합계 불일치는 시간이 올바를 때만 따진다. 시간이 틀리면 총 근무시간 자체가 의미 없다.
    const hoursMissing = matters.findIndex(matterHoursMissing)
    const billingMissing = matters.findIndex(billingDetailMissing)
    const sumHours = matters.reduce((acc, m) => acc + (parseFloat(m.hours) || 0), 0)
    const sumMismatch = !firstTimeError && Math.abs(currentTotal - sumHours) > 0.01
    // 출퇴근이 비어 있으면 총 근무시간이 정해지지 않아 안건 시간을 따질 근거가 없다. 출퇴근 오류만 먼저 보여 준다.
    const timesEmpty = !startTime || !endTime
    const matterError = !timesEmpty && (hoursMissing >= 0 || billingMissing >= 0 || sumMismatch)
    if (firstTimeError || matterError) {
      // 예전 저장 실패 문구가 새 검증 오류와 함께 남지 않게 지운다
      setSaveError(null)
      if (firstTimeError) setShowTimeErrors(true)
      if (matterError) setShowMatterErrors(true)
      // 화면 순서대로 첫 오류 칸: 안건마다 시간 칸이 청구 세부 칸보다 위에 있다
      const firstMatterError = matters.findIndex((m) => matterHoursMissing(m) || billingDetailMissing(m))
      focusField(
        firstTimeError ??
          (firstMatterError >= 0
            ? matterHoursMissing(matters[firstMatterError])
              ? matterHoursId(firstMatterError)
              : matterPlaceId(firstMatterError)
            : // 보통 마지막에 추가·수정한 안건이 합계를 어긋나게 한다
              matterHoursId(matters.length - 1))
      )
      return false
    }

    setSaveError(null)
    setLoading(true)
    // 예상 못 한 예외(네트워크 끊김 중 응답 해석 실패 등)에도 저장 버튼이 "처리 중"에 멈추지 않게 finally에서 푼다
    try {

      const { data: savedLog, error } = await supabase
        .from('work_logs')
        .upsert(
          {
            user_id: user.id,
            date: dayjs(selectedDate).format('YYYY-MM-DD'),
            start_time: startTime,
            end_time: endTime,
            break_minutes: parseInt(breakMinutes),
            memo,
            is_next_day: isNextDay,
          },
          { onConflict: 'user_id,date' }
        )
        .select('id')
        .single()

      if (error || !savedLog) {
        console.error('근무기록 저장 실패', error)
        setSaveError(describeSaveError(error, '저장하지 못했어요.'))
        revealSaveError()
        return false
      }

      // 새 안건을 먼저 넣고, 성공한 뒤에 예전 안건을 지운다.
      // (먼저 지우면 넣기가 실패했을 때 그날 안건이 하나도 남지 않는다)
      const { data: insertedMatters, error: mattersError } = await supabase.from('work_log_matters').insert(
        matters.map((m, idx) => ({
          work_log_id: savedLog.id,
          category: m.category,
          hours: parseFloat(m.hours),
          matter_place: m.category === '청구안건' ? m.matter.place || null : null,
          matter_division: m.category === '청구안건' ? m.matter.division || null : null,
          matter_content: m.category === '청구안건' ? m.matter.content || null : null,
          matter_cost_code: m.category === '청구안건' ? m.matter.costCode || null : null,
          sort_order: idx,
        }))
      ).select('id')

      let cleanupError = null
      if (!mattersError && insertedMatters) {
        const keepIds = insertedMatters.map((m) => m.id).join(',')
        const { error: deleteError } = await supabase
          .from('work_log_matters')
          .delete()
          .eq('work_log_id', savedLog.id)
          .not('id', 'in', `(${keepIds})`)
        cleanupError = deleteError
      }

      if (mattersError || cleanupError) {
        console.error('안건 저장 실패', mattersError || cleanupError)
        setSaveError(describeSaveError(mattersError || cleanupError, '안건별 공수를 저장하지 못했어요.'))
        revealSaveError()
      } else {
        // 주간 목록에 아직 기록이 빠진 날이 있으면, 저장 알림에서 바로 그날로 넘어갈 수 있게 한다
        const savedDate = dayjs(selectedDate).format('YYYY-MM-DD')
        // 저장한 날 뒤쪽의 빈 날을 먼저, 없으면 앞쪽의 빈 날을 고른다
        // 주간 조회가 실패한 상태면 빈 날 판정을 믿을 수 없으니 제안하지 않는다
        const emptyRows = weeklyError ? [] : weekRows.filter((row) => !row.log && row.date !== savedDate)
        const nextEmpty = emptyRows.find((row) => row.date > savedDate) ?? emptyRows[0]
        showToast(
          'success',
          '저장했어요.',
          nextEmpty
            ? {
                label: `${dayjs(nextEmpty.date).format('M/D')} 입력하기`,
                onClick: () => {
                  setToast(null)
                  goToDateRef.current(dayjs(nextEmpty.date).toDate(), { reveal: true })
                },
              }
            : undefined
        )
        setHasSavedLog(true)
        setPrefilledFrom(null)
        setCleanFormKey(workFormKey({ startTime, endTime, breakMinutes, memo, isNextDay, matters }))
        prefillCache.current = null
        setIsLocked(true)
        fetchWeeklyLogs()
        fetchMonthlyLogs()
        matters.filter((m) => m.category === '청구안건').forEach((m) => recordMatterUsage(m.matter))
      }
      return !(mattersError || cleanupError)
    } catch (e) {
      console.error('근무기록 저장 중 예외', e)
      setSaveError(describeSaveError(e, '저장하지 못했어요.'))
      revealSaveError()
      return false
    } finally {
      setLoading(false)
    }
  }
  // 삭제한 근무기록을 되돌릴 때 쓰는 값. 칩처럼 삭제에도 되돌리기를 준다(영향이 더 큰 동작이라 더 필요하다).
  type DeletedLog = {
    log: { start_time: string; end_time: string; break_minutes: number; memo: string | null; is_next_day: boolean }
    matters: {
      category: string
      hours: number
      matter_place: string | null
      matter_division: string | null
      matter_content: string | null
      matter_cost_code: string | null
      sort_order: number
    }[]
  }
  // 되돌리기는 삭제 뒤 몇 초 안에 누르므로, 그때의 "작성 중" 여부를 본다(작성 중이면 폼을 다시 불러오지 않는다)
  const isFormDirtyRef = useRef(false)
  useEffect(() => {
    isFormDirtyRef.current = isFormDirty
  })
  const restoreDeletedLog = async (dateStr: string, backup: DeletedLog) => {
    setToast(null)
    const { data: restored, error } = await supabase
      .from('work_logs')
      .insert({ ...backup.log, user_id: user.id, date: dateStr })
      .select('id')
      .single()
    const { error: mattersError } =
      !error && restored && backup.matters.length > 0
        ? await supabase
            .from('work_log_matters')
            .insert(backup.matters.map((m) => ({ ...m, work_log_id: restored.id })))
        : { error: null }
    fetchWeeklyLogs()
    fetchMonthlyLogs()
    if (error || mattersError) {
      console.error('근무기록 되돌리기 실패', error || mattersError)
      showToast('error', '되돌리지 못했어요. 잠시 후 다시 시도해 주세요.')
      return
    }
    showToast('success', `${dayjs(dateStr).format('M월 D일')} 근무기록을 되돌렸어요.`)
    if (dayjs(selectedDateRef.current).format('YYYY-MM-DD') === dateStr && !isFormDirtyRef.current) {
      loadDay(selectedDateRef.current)
    }
  }

  const handleDelete = async () => {
    if (dayLoading) return
    setDeleteLoading(true)
    const dateStr = dayjs(selectedDate).format('YYYY-MM-DD')
    // 되돌리기용으로 지우기 전 값을 받아 둔다. 못 받으면 삭제는 그대로 하고 되돌리기만 없다.
    const { data: backupLog } = await supabase
      .from('work_logs')
      .select('id, start_time, end_time, break_minutes, memo, is_next_day')
      .eq('user_id', user.id)
      .eq('date', dateStr)
      .maybeSingle()
    const { data: backupMatters } = backupLog
      ? await supabase
          .from('work_log_matters')
          .select('category, hours, matter_place, matter_division, matter_content, matter_cost_code, sort_order')
          .eq('work_log_id', backupLog.id)
      : { data: null }
    const { error } = await supabase
      .from('work_logs')
      .delete()
      .eq('user_id', user.id)
      .eq('date', dateStr)
    if (error) {
      console.error('근무기록 삭제 실패', error)
      setDeleteLoading(false)
      showToast('error', '삭제하지 못했어요. 잠시 후 다시 시도해 주세요.')
      return
    }
    const backup: DeletedLog | null =
      backupLog && backupMatters
        ? {
            log: {
              start_time: backupLog.start_time,
              end_time: backupLog.end_time,
              break_minutes: backupLog.break_minutes,
              memo: backupLog.memo,
              is_next_day: backupLog.is_next_day,
            },
            matters: backupMatters,
          }
        : null
    showToast(
      'success',
      '근무기록을 삭제했어요.',
      backup ? { label: '되돌리기', onClick: () => restoreDeletedLog(dateStr, backup) } : undefined
    )
    setHasSavedLog(false)
    prefillCache.current = null
    clearWorkForm()
    setIsLocked(false)
    fetchWeeklyLogs()
    fetchMonthlyLogs()
    setDeleteLoading(false)
  }
  // 날짜를 고른 뒤 입력 카드가 화면 위쪽에 보이지 않으면 카드로 스크롤한다.
  // PC는 카드가 이미 보여서 움직이지 않고, 모바일(카드가 달력 아래)에서만 실제로 스크롤된다.
  const revealEntryCard = () => {
    requestAnimationFrame(() => {
      const el = document.getElementById('work-entry')
      if (!el) return
      const top = el.getBoundingClientRect().top
      if (top >= 0 && top <= window.innerHeight / 2) return
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' })
    })
  }

  // 달력 방향키: ←→ 하루, ↑↓ 한 주, Home/End 주의 처음/끝, PageUp/PageDown 한 달
  /**
   * 날짜를 옮기는 모든 경로(달력 클릭·방향키, 주간 목록의 입력하기)가 여기를 지난다.
   * 저장하지 않은 변경이 있으면 바로 옮기지 않고 확인을 받는다.
   */
  const goToDate = (date: Date, opts: { reveal?: boolean; focusTile?: boolean } = {}) => {
    const nav = { date, reveal: !!opts.reveal, focusTile: !!opts.focusTile }
    // 같은 날을 다시 누르면 다시 불러오지 않는다 (불러오면 입력 중인 값이 사라진다)
    if (dayjs(date).isSame(selectedDate, 'day')) {
      setViewedMonth(dayjs(date).startOf('month').toDate())
      if (nav.reveal) revealEntryCard()
      return
    }
    if (isFormDirty) setPendingNav(nav)
    else commitNav(nav)
  }
  const commitNav = (nav: { date: Date; reveal: boolean; focusTile: boolean }) => {
    setSelectedDate(nav.date)
    setViewedMonth(dayjs(nav.date).startOf('month').toDate())
    if (nav.reveal) revealEntryCard()
    // 방향키로 옮겼으면 다시 그려진 선택 칸으로 포커스를 따라 옮긴다
    if (nav.focusTile) {
      requestAnimationFrame(() =>
        document.querySelector<HTMLButtonElement>('.react-calendar__tile--active')?.focus()
      )
    }
  }

  // 저장 알림의 "다음 빈 날"은 저장이 끝난 뒤에 누르므로, 그때의 goToDate(저장 안 한 변경 판단)를 쓴다
  const goToDateRef = useRef(goToDate)
  useEffect(() => {
    goToDateRef.current = goToDate
  })

  const handleCalendarKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    if (!target.classList.contains('react-calendar__month-view__days__day')) return
    // 선택한 날짜가 보고 있는 달 밖이면 그 달 1일에서 출발한다
    const d = dayjs(selectedDate).isSame(viewedMonth, 'month')
      ? dayjs(selectedDate).startOf('day')
      : dayjs(viewedMonth).startOf('month')
    const moves: Record<string, dayjs.Dayjs> = {
      ArrowLeft: d.subtract(1, 'day'),
      ArrowRight: d.add(1, 'day'),
      ArrowUp: d.subtract(1, 'week'),
      ArrowDown: d.add(1, 'week'),
      Home: d.startOf('isoWeek'),
      End: d.endOf('isoWeek').startOf('day'),
      PageUp: d.subtract(1, 'month'),
      PageDown: d.add(1, 'month'),
    }
    const next = moves[e.key]
    if (!next) return
    e.preventDefault()
    goToDate(next.toDate(), { focusTile: true })
  }

  const isHoliday = (date: Date) => isHolidayShared(date, substituteHolidays)
  const holidaySelected = isHoliday(selectedDate)
  // 휴일이면 그날의 휴일근무 결재 요청을 찾아, 요청했는지를 사용자 기억 대신 화면이 알려 준다.
  // undefined: 아직 모름(불러오는 중·실패), null: 요청 없음. 조회만 하고 쓰지 않는다.
  const [holidayRequest, setHolidayRequest] = useState<{ date: string; status: ApprovalStatus | null } | null>(null)
  const selectedDateKey = dayjs(selectedDate).format('YYYY-MM-DD')
  useEffect(() => {
    if (!user || !holidaySelected) return
    let cancelled = false
    supabase
      .from('approval_requests')
      .select('status')
      .eq('requester_id', user.id)
      .eq('type', 'holiday')
      .contains('dates', [selectedDateKey])
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data, error }) => {
        if (cancelled || error) return
        setHolidayRequest({ date: selectedDateKey, status: (data?.[0]?.status as ApprovalStatus) ?? null })
      })
    return () => {
      cancelled = true
    }
  }, [user, holidaySelected, selectedDateKey])
  const holidayRequestStatus: ApprovalStatus | null | undefined =
    holidayRequest?.date === selectedDateKey ? holidayRequest.status : undefined
  // 달력 상단(‹ YYYY년 M월 ›)과 년/월 선택은 팀 달력(TeamMonthCalendar)과 같은 구성으로 직접 그린다.
  // 월을 옮기면 기존처럼 선택 날짜가 그 달 1일로 바뀌고, 달력은 선택 날짜의 달을 보여준다.
  // 월 화살표·연월 선택은 보는 달만 바꾼다. 날짜를 눌러야 입력 카드가 그 날로 바뀐다.
  const viewMonth = dayjs(viewedMonth)
  const moveCalendarMonth = (target: dayjs.Dayjs) => setViewedMonth(target.startOf('month').toDate())
  const calendarYearOptions = (() => {
    const nowYear = dayjs().year()
    const years: number[] = []
    for (let y = nowYear; y >= nowYear - 5; y--) years.push(y)
    // 화살표로 범위 밖의 연도까지 넘어간 경우에도 select가 비지 않도록 현재 보는 연도를 포함한다.
    if (!years.includes(viewMonth.year())) {
      years.push(viewMonth.year())
      years.sort((a, b) => b - a)
    }
    return years
  })()
  const calendarMonthOptions = Array.from({ length: 12 }, (_, i) => i + 1)

  // 근무기록 달력 칸에 붙일 클래스. 실제 색/모양은 globals.css의 .react-calendar 스타일(wt-*)이 정한다.
  // 오늘/선택 날짜는 react-calendar가 붙이는 --now / --active 클래스를 CSS에서 처리한다.
  const getTileClassName = ({ date, view }: { date: Date; view: string }) => {
    if (view !== 'month') return ''
    const day = date.getDay()
    const dateStr = dayjs(date).format('YYYY-MM-DD')
    const hasLog = monthlyLogs.some((log) => log.date === dateStr)
    const vacationOnDate = monthlyVacations.find((v) => v.date === dateStr)
    const isHalfDay = vacationOnDate?.type === 'morning' || vacationOnDate?.type === 'afternoon'
    const isSubstitute = substituteHolidays.includes(dateStr)

    const classes: string[] = []
    if (isHalfDay) {
      // 반차: 대각선 두 색. 근무기록이 있으면 근무 쪽이 파란색, 없으면 비워 둔다.
      classes.push(vacationOnDate.type === 'morning' ? 'wt-half-am' : 'wt-half-pm')
      if (hasLog) classes.push('wt-haslog')
    } else if (vacationOnDate) {
      classes.push('wt-vac')
    } else if (hasLog) {
      classes.push('wt-work')
    } else {
      classes.push('wt-plain')
    }

    if (day === 6) classes.push('wt-sat')
    else if (day === 0 || isPublicHoliday(date) || isSubstitute) classes.push('wt-red')

    return classes.join(' ')
  }
  const getWeekStart = (date: Date) => dayjs(date).startOf('isoWeek').format('YYYY-MM-DD')

  // 원격근무인 날은 날짜 숫자 아래에 점으로 표시 (위치/색은 globals.css의 .wt-remote-dot)
  const getTileContent = ({ date, view }: { date: Date; view: string }) => {
    if (view !== 'month') return null
    const dateStr = dayjs(date).format('YYYY-MM-DD')
    const isRemoteOnDate = monthlyRemoteWorks.some((remoteWork) => remoteWork.date === dateStr)
    // 색으로만 보이는 상태를 스크린리더에도 읽어 준다 ("12월 3일, 근무 기록, 원격근무")
    const vacationOnDate = monthlyVacations.find((v) => v.date === dateStr)
    const status = [
      monthlyLogs.some((log) => log.date === dateStr) ? '근무기록' : null,
      vacationOnDate ? VACATION_TYPE_LABEL[vacationOnDate.type as VacationType] : null,
      isRemoteOnDate ? '원격근무' : null,
    ].filter(Boolean)
    return (
      <>
        {isRemoteOnDate && <span className="wt-remote-dot" aria-hidden="true" />}
        {status.length > 0 && <span className="sr-only">, {status.join(', ')}</span>}
      </>
    )
  }
  const calcHours = (log: any) => calcWorkHours(log).toFixed(2)

  const totalWeeklyHours = sumWorkHours(weeklyLogs)

  // 주간 목록: 기록이 있는 날 + 기록이 빠진 지난 평일(공휴일·연차·특휴 제외).
  // 오늘은 아직 끝나지 않은 날이라 빠진 날로 세지 않는다(빈 날 수와 "다음 빈 날" 제안이 부풀지 않게).
  const today = dayjs().format('YYYY-MM-DD')
  const weekRows = Array.from({ length: 7 }, (_, i) =>
    dayjs(viewedWeek).startOf('isoWeek').add(i, 'day')
  )
    .map((d) => {
      const date = d.format('YYYY-MM-DD')
      const log = weeklyLogs.find((l) => l.date === date)
      if (log) return { date, log }
      const vac = weeklyVacations.find((v) => v.date === date)?.type
      const missing =
        d.isoWeekday() <= 5 &&
        date < today &&
        !isHoliday(d.toDate()) &&
        vac !== 'annual' &&
        vac !== 'special'
      return missing ? { date, log: null } : null
    })
    .filter((row): row is { date: string; log: any } => row !== null)

  // 기록 없는 날이 3일 이상이면 접어서 요약한다. 지금 보고 있는 날도 기록이 없으면 함께 접는다
  // (바로 위 입력 카드와 같은 정보라 "입력 중" 줄만 남으면 목록이 아무것도 알려 주지 않는다).
  const selectedDateStr = dayjs(selectedDate).format('YYYY-MM-DD')
  const emptyRowCount = weekRows.filter((row) => !row.log).length
  const collapsibleEmpty = emptyRowCount >= 3
  const collapsed = collapsibleEmpty && !showEmptyRows
  const visibleWeekRows = collapsed ? weekRows.filter((row) => row.log) : weekRows
  const hiddenEmptyRows = weekRows.filter((row) => !row.log)

  const weekdayHours = weeklyLogs
    .filter((log) => !isHoliday(new Date(log.date)))
    .reduce((acc, log) => acc + parseFloat(calcHours(log)), 0)

  const weekendHours = weeklyLogs
    .filter((log) => isHoliday(new Date(log.date)))
    .reduce((acc, log) => acc + parseFloat(calcHours(log)), 0)

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
      <div className="max-w-2xl lg:max-w-5xl mx-auto">
        {/* 헤더 */}
        {/* 모바일은 하단 탭이 이미 현재 화면을 알려 주므로 제목을 줄여 입력 카드를 위로 올린다 */}
        <div className="flex justify-between items-center mb-3 sm:mb-6">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight dark:text-white">근무기록</h1>
        </div>

        {/* 모바일: 위에서 아래로 한 줄 / PC(lg 이상): 왼쪽 달력·휴가칩(스크롤해도 고정) + 오른쪽 입력 영역
            (출장 정산 페이지와 같은 22rem + 나머지 구성) */}
        <div className="lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-4 lg:items-start">
        {/* 왼쪽: 스크롤과 무관하게 화면에 고정 (TopNav 높이 2.75rem + 여백). 고정한 뒤에도 넘치면 이 안에서만 스크롤 */}
        {/* 화면이 낮으면(900px 미만) 고정하지 않고 페이지와 함께 스크롤한다. 고정하면 열 안에 스크롤이 하나 더 생겨 휴가 현황이 숨는다 */}
        <div className="lg-tall:sticky lg-tall:top-[3.75rem] lg-tall:max-h-[calc(100dvh-4.5rem)] lg-tall:overflow-y-auto">
        {/* 달력 */}
        <div className={`${PANEL_CLASS} p-3 mb-4`}>
          <div className="w-full">
            <div className="min-w-0 w-[350px] max-w-full mx-auto">
              {/* 월 이동 + 년/월 선택 (팀 캘린더와 같은 화살표 + 라벨 구성) */}
              <div className="relative flex items-center justify-center gap-1 mb-2 px-0.5">
                <button
                  type="button"
                  onClick={() => moveCalendarMonth(viewMonth.subtract(1, 'month'))}
                  className={ICON_BUTTON_CLASS}
                  aria-label="이전 달"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="relative">
                  <button
                    type="button"
                    ref={monthPickerTriggerRef}
                    onClick={() => setMonthPickerOpen((open) => !open)}
                    aria-expanded={monthPickerOpen}
                    aria-haspopup="true"
                    className="px-2 py-1.5 rounded-lg text-sm font-semibold text-gray-900 transition duration-100 ease-linear hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-white dark:hover:bg-zinc-800"
                  >
                    {viewMonth.format('YYYY년 M월')}
                  </button>
                  {monthPickerOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setMonthPickerOpen(false)} />
                      <div className="absolute z-20 top-full left-1/2 -translate-x-1/2 mt-1 flex gap-1.5 rounded-xl bg-white shadow-lg ring-1 ring-gray-200 dark:bg-zinc-800 dark:ring-zinc-700 animate-pop-in p-2">
                        <select
                          autoFocus
                          value={viewMonth.year()}
                          onChange={(e) => {
                            moveCalendarMonth(viewMonth.year(Number(e.target.value)))
                            closeMonthPicker()
                          }}
                          className={`min-h-9 px-2.5 py-1 text-sm ${FIELD_SKIN}`}
                          aria-label="연도 선택"
                        >
                          {calendarYearOptions.map((y) => (
                            <option key={y} value={y}>
                              {y}년
                            </option>
                          ))}
                        </select>
                        <select
                          value={viewMonth.month() + 1}
                          onChange={(e) => {
                            moveCalendarMonth(viewMonth.month(Number(e.target.value) - 1))
                            closeMonthPicker()
                          }}
                          className={`min-h-9 px-2.5 py-1 text-sm ${FIELD_SKIN}`}
                          aria-label="월 선택"
                        >
                          {calendarMonthOptions.map((m) => (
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
                  type="button"
                  onClick={() => moveCalendarMonth(viewMonth.add(1, 'month'))}
                  className={ICON_BUTTON_CLASS}
                  aria-label="다음 달"
                >
                  <ChevronRight size={18} />
                </button>
                {/* 다른 달·날짜로 옮겨 갔을 때만 오늘로 돌아오는 버튼을 보인다(오늘을 보고 있으면 할 일이 없다) */}
                {(!viewMonth.isSame(dayjs(), 'month') || !dayjs(selectedDate).isSame(dayjs(), 'day')) && (
                  <span className="absolute right-0">
                    <button
                      type="button"
                      onClick={() => goToDate(new Date())}
                      className={`${MINI_BUTTON_CLASS} ${MINI_BUTTON_OFF} before:-inset-y-2.5 before:-inset-x-1`}
                    >
                      오늘
                    </button>
                  </span>
                )}
              </div>

              <div ref={calendarRef} onKeyDown={handleCalendarKeyDown}>
              <Calendar
                onChange={(date, event) =>
                  // 마우스·터치로 고른 경우만 스크롤한다. 키보드(detail 0)는 달력에 포커스가 남아 있어야 한다.
                  goToDate(date as Date, { reveal: (event as unknown as MouseEvent).detail > 0 })
                }
                value={selectedDate}
                activeStartDate={viewMonth.toDate()}
                locale="ko-KR"
                tileClassName={getTileClassName}
                tileContent={getTileContent}
                // 기본 네비게이션 대신 위에서 직접 그린 상단을 쓴다.
                showNavigation={false}
                // 연도/월 보기로 넘어가지 않게 월 보기로 고정 (년/월 선택은 위의 팝업이 담당)
                minDetail="month"
                // 날짜는 "26일"이 아니라 숫자만 표시
                formatDay={(_, date) => String(date.getDate())}
              />
              </div>
              <p className="sr-only">방향키로 날짜를 옮길 수 있어요.</p>
              {/* 키보드로 날짜를 고른 뒤 칩·휴가 현황을 건너뛰고 바로 입력으로 간다. 포커스를 받을 때만 보인다. */}
              <button
                type="button"
                onClick={() => {
                  // 입력할 수 있으면 출근 시 칸으로, 저장된 날(잠김)이면 입력 카드 제목으로 옮긴다
                  const start = document.getElementById('start-time') as HTMLSelectElement | null
                  if (start && !start.disabled) {
                    start.focus()
                    return
                  }
                  const heading = document.querySelector<HTMLElement>('#work-entry h2')
                  heading?.setAttribute('tabindex', '-1')
                  heading?.focus()
                }}
                className="sr-only focus:not-sr-only focus:mt-2 focus:inline-flex focus:min-h-8 focus:items-center focus:rounded-md focus:px-2 focus:text-sm focus:font-medium focus:text-brand-700 focus:outline-2 focus:outline-brand-500 dark:focus:text-brand-300"
              >
                근무 입력으로 건너뛰기
              </button>
              {/* 칸 색이 무슨 뜻인지 바로 알 수 있게 범례를 둔다. 색 값은 달력과 같은 CSS 변수(--wt-*)를 쓴다. */}
              {calendarError && (
                <div role="alert" className="mt-3 flex items-center justify-between gap-2 text-sm text-red-700 dark:text-red-300">
                  <span className="break-keep">달력 표시를 불러오지 못했어요. 칠해지지 않은 날도 기록이 있을 수 있어요.</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      fetchMonthlyLogs()
                      fetchMonthlyVacations()
                      fetchMonthlyRemoteWorks()
                    }}
                    className="shrink-0"
                  >
                    다시 시도
                  </Button>
                </div>
              )}
              <ul className="wt-legend mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-gray-600 dark:text-zinc-400">
                <li className="flex items-center gap-1">
                  <span className="size-3.5 rounded" style={{ background: 'var(--wt-work)', boxShadow: 'inset 0 0 0 1px var(--wt-work-edge)' }} aria-hidden="true" />
                  근무
                </li>
                <li className="flex items-center gap-1">
                  <span className="size-3.5 rounded" style={{ background: 'var(--wt-vac)', boxShadow: 'inset 0 0 0 1px var(--wt-vac-edge)' }} aria-hidden="true" />
                  휴가
                </li>
                <li className="flex items-center gap-1">
                  {/* 반차 견본은 휴가와 헷갈리지 않게, 달력의 기본 반차 칸처럼 절반만 칠한다(나머지 절반은 비움) */}
                  <span
                    className="size-3.5 rounded"
                    style={{
                      background: 'linear-gradient(to bottom right, var(--wt-vac) 49.5%, transparent 50.5%)',
                      boxShadow: 'inset 0 0 0 1px var(--wt-vac-edge)',
                    }}
                    aria-hidden="true"
                  />
                  반차
                </li>
                <li className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--wt-dot)' }} aria-hidden="true" />
                  원격
                </li>
                <li className="flex items-center gap-1">
                  <span
                    className="size-3.5 rounded"
                    style={{ background: 'var(--wt-today-bg)', boxShadow: 'inset 0 0 0 2px var(--wt-today-edge)' }}
                    aria-hidden="true"
                  />
                  오늘
                </li>
              </ul>
            </div>
          </div>
        </div>
        {/* 휴가 · 원격근무 — 누르면 바로 저장되는 칩. 선택된 칩은 ✕(다시 누르면 취소).
            좁은 화면: 휴가 4개 한 줄 + 원격근무 한 줄 / 넓은 화면: 5개 한 줄
            날짜를 불러오는 동안은 입력 카드와 같이 잠그고 잠깐 뒤 흐리게 한다 (이전 날짜 상태로 처리되지 않게) */}
        <div
          inert={dayLoading}
          aria-busy={dayLoading}
          className={`${PANEL_CLASS} p-3 mb-4 transition-opacity ${
            dayLoading ? 'opacity-50 delay-200' : ''
          }`}
        >
          {/* 칩은 결재 없이 달력에 바로 표시하는 "근태 표시"다. 휴가 신청(결재)과 헷갈리지 않게 이름과 길을 함께 둔다. */}
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-0.5">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-zinc-100">근태 표시</h2>
              {/* 흩어진 한 줄 안내 대신, 칩 표시가 결재·휴가 일수·근무기록에 어떻게 이어지는지 한곳에서 본다 */}
              <button
                type="button"
                onClick={() => setChipHelpOpen((v) => !v)}
                aria-expanded={chipHelpOpen}
                aria-controls="chip-help"
                aria-label="근태 표시 도움말"
                // 보이는 크기는 제목 줄(28px)에 맞추고, 누르는 영역은 before:로 44px까지 넓힌다
                className="relative inline-flex size-7 items-center justify-center rounded-md text-gray-500 transition duration-100 ease-linear hover:bg-gray-50 hover:text-gray-700 before:absolute before:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
              >
                <CircleHelp size={15} aria-hidden="true" />
              </button>
            </div>
            {/* 결재 화면에서 날짜·휴가 종류를 다시 고르지 않게 미리 채워서 연다.
                휴일에는 휴가를 표시하지 않으므로 휴가 결재 링크도 숨긴다(휴일근무 결재는 입력 카드의 안내에서 연다). */}
            {!holidaySelected && (
            <Link
              href={`/approval?new=vacation&date=${dayjs(selectedDate).format('YYYY-MM-DD')}${
                vacation && vacation in VACATION_TYPE_LABEL ? `&vacationType=${vacation}` : ''
              }`}
              onClick={guardLeave}
              // 글자는 작아도 누르는 영역은 24px 이상
              className="inline-flex min-h-6 items-center text-xs font-medium text-brand-700 hover:underline underline-offset-2 dark:text-brand-300"
            >
              휴가 결재 요청
            </Link>
            )}
          </div>
          {chipHelpOpen && (
            <ul
              id="chip-help"
              className="mb-3 space-y-2 rounded-lg bg-gray-50 px-3 py-2.5 text-xs break-keep text-gray-700 dark:bg-zinc-900 dark:text-zinc-300"
            >
              {/* 같은 날 바뀌는 상태 안내(취소·휴일)는 칩 아래 한 줄에 있으므로, 여기는 늘 같은 규칙만 세 묶음으로 둔다 */}
              <li>
                <span className="font-semibold">칩을 누르면</span> 결재 없이 달력에 바로 표시돼요. 연차·특휴는 그날
                근무기록과 원격근무 표시를 지워요. 원격근무는 반차와 함께 켤 수 있어요.
              </li>
              <li>
                <span className="font-semibold">휴가 일수</span>는 연차 1일, 반차 0.5일로 바로 반영돼요. 특휴/대휴는
                세지 않아요.
              </li>
              <li>
                <span className="font-semibold">결재</span>가 필요한 휴가와 휴일근무는 결재 화면에서 따로 요청해요.
              </li>
            </ul>
          )}
          {/* 휴가(그날의 종류, 하나만)와 원격근무(근무 형태, 휴가와 함께 켤 수 있음)는 축이 달라 줄과 소제목을 나눈다.
              같은 격자에 두면 다섯 개 중 하나만 고르는 묶음처럼 보였다. */}
          <p id="chip-vacation-label" className="mb-1 text-xs text-gray-600 dark:text-zinc-400">
            휴가
          </p>
          <div role="group" aria-labelledby="chip-vacation-label" className="grid grid-cols-4 gap-2">
            {(['annual', 'morning', 'afternoon', 'special'] as const).map((type) => (
              <button
                key={type}
                onClick={() => requestVacation(type)}
                disabled={vacationLoading || dayLoadError || (holidaySelected && vacation !== type)}
                aria-pressed={vacation === type}
                aria-busy={busyChip === type || undefined}
                className={`${CHIP_BASE} ${
                  dayLoadError || (holidaySelected && vacation !== type)
                    ? CHIP_DISABLED
                    : vacation === type
                      ? 'bg-orange-50 text-orange-800 ring-orange-300 dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-500/50'
                      : `${CHIP_IDLE} text-gray-700 dark:text-zinc-300`
                }`}
              >
                {/* 앞쪽 한 칸에 상태 표시를 둔다: 처리 중이면 스피너, 켜지면 체크, 꺼지면 작은 상태색 점.
                    체크를 글자 뒤에 두면 좁은 칩에서 폭이 0으로 눌려 사라졌다. */}
                {busyChip === type ? (
                  <Loader2 size={12} strokeWidth={3} aria-hidden="true" className="shrink-0 animate-spin motion-reduce:animate-none" />
                ) : vacation === type ? (
                  <Check size={12} strokeWidth={3} aria-hidden="true" className="shrink-0" />
                ) : (
                  // 꺼진 칩은 회색 글자 + 작은 상태색 점. 색 글자·tint 바탕은 켜졌을 때만 쓴다.
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-full ${
                      dayLoadError || holidaySelected ? 'bg-gray-300 dark:bg-zinc-600' : 'bg-orange-500'
                    }`}
                  />
                )}
                {VACATION_TYPE_LABEL[type]}
              </button>
            ))}
          </div>
          <p id="chip-work-label" className="mt-2.5 mb-1 text-xs text-gray-600 dark:text-zinc-400">
            근무 형태
          </p>
          <div role="group" aria-labelledby="chip-work-label" className="grid grid-cols-4 gap-2">
            <button
              onClick={handleRemote}
              disabled={remoteLoading || isAnnualVacation || dayLoadError}
              aria-pressed={isRemote}
              aria-busy={busyChip === 'remote' || undefined}
              // 휴가 칩과 같은 크기로 둔다(혼자 한 줄을 다 차지하면 버튼처럼 무거워 보인다)
              className={`${CHIP_BASE} ${
                isRemote && !dayLoadError
                  ? 'bg-blue-50 text-blue-800 ring-blue-300 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-500/50'
                  : isAnnualVacation || dayLoadError
                    ? CHIP_DISABLED
                    : `${CHIP_IDLE} text-gray-700 dark:text-zinc-300`
              }`}
            >
              {busyChip === 'remote' ? (
                <Loader2 size={12} strokeWidth={3} aria-hidden="true" className="shrink-0 animate-spin motion-reduce:animate-none" />
              ) : isRemote ? (
                <Check size={12} strokeWidth={3} aria-hidden="true" className="shrink-0" />
              ) : (
                <span
                  aria-hidden="true"
                  className={`size-1.5 shrink-0 rounded-full ${
                    isAnnualVacation || dayLoadError ? 'bg-gray-300 dark:bg-zinc-600' : 'bg-blue-500'
                  }`}
                />
              )}
              원격근무
            </button>
          </div>
          <p className="mt-2 text-xs break-keep text-gray-600 dark:text-zinc-400">
            {/* 칩이 어느 날짜에 적용되는지 여기서 바로 보이게 한다 (PC에서는 날짜가 오른쪽 카드에만 있다) */}
            {dayLoadError
              ? '이 날의 기록을 불러온 뒤에 누를 수 있어요.'
              : holidaySelected
                ? '휴일에는 휴가를 표시하지 않아요. 원격근무만 표시할 수 있어요.'
              : vacation || isRemote
                ? // 켜진 칩이 결재까지 끝난 것으로 오해하지 않게, 켜졌을 때는 "표시만 됐다"를 밝힌다
                  `${dayjs(selectedDate).format('M월 D일 (ddd)')}에 ${[
                    vacation ? VACATION_TYPE_LABEL[vacation as VacationType] : null,
                    isRemote ? '원격근무' : null,
                  ]
                    .filter(Boolean)
                    .join('·')} 표시만 됐어요. 결재가 필요하면 따로 요청해 주세요.`
              : `${dayjs(selectedDate).format('M월 D일 (ddd)')}에 바로 표시되고, 한 번 더 누르면 취소돼요.`}
          </p>
        </div>

        {/* 휴가 현황 — 연차 칩을 누르기 전에 잔여를 볼 수 있게 PC·모바일 모두 칩 아래에 둔다 */}
        {/* 모바일은 매일 쓰는 입력 카드가 먼저 보이게 휴가 현황을 입력 카드 아래로 내린다 */}
        {user && isDesktop === true && (
          <VacationStatusCard userId={user.id} refreshKey={vacation} onLinkClick={guardLeave} />
        )}
        </div>

        {/* 오른쪽: 입력/요약 영역 (페이지 스크롤은 이 영역이 담당) */}
        <div className="min-w-0">
        {/* 근무시간 입력 — 이 화면의 주인공. 다른 카드보다 여백과 제목을 한 단계 키운다. */}
        <section
          id="work-entry"
          // 날짜를 불러오는 동안은 이전 날짜의 값이 보이므로 누를 수 없게 잠근다.
          // 흐림은 잠깐 뒤에 걸어서 빠른 응답에는 깜빡이지 않게 한다.
          inert={dayLoading}
          aria-busy={dayLoading}
          // 상단 바(h-11) 아래로 붙도록 스크롤 여백을 둔다
          className={`scroll-mt-14 ${PANEL_CLASS} p-4 sm:p-5 mb-4 transition-opacity ${
            dayLoading ? 'opacity-50 delay-200' : ''
          }`}
        >
          <div className="flex justify-between items-center gap-3 mb-4">
            <h2 className="min-w-0 text-lg font-semibold break-keep dark:text-white">
              {/* 좁은 화면에서 날짜 중간("4일 / (금)")이 끊기지 않게 날짜는 한 덩어리로 둔다 */}
              <span className="whitespace-nowrap">
                {dayjs(selectedDate).format(
                  dayjs(selectedDate).isSame(dayjs(), 'year') ? 'M월 D일 (ddd)' : 'YYYY년 M월 D일 (ddd)'
                )}
              </span>{' '}
              {isAnnualVacation ? '휴가' : showSummary ? '근무기록' : '근무 입력'}
              {showSummary && (
                <Badge tone="success" className="ml-2 align-middle">
                  저장됨
                </Badge>
              )}
              {/* 저장하지 않은 변경이 있으면 제목에서 바로 보이게 한다 (DESIGN.md: Warning = 저장 안 한 변경) */}
              {isFormDirty && (
                <Badge tone="warning" className="ml-2 align-middle">
                  저장 안 함
                </Badge>
              )}
            </h2>
            {isLocked && !isAnnualVacation && !dayLoadError && (
              // 모바일은 손가락으로 누르므로 44px, 두 버튼 사이도 띄운다 (PC는 보조 버튼 크기)
              <div className="flex gap-3 lg:gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setIsLocked(false)}
                  className="min-h-11 lg:min-h-0 flex items-center gap-1"
                >
                  <Pencil size={12} strokeWidth={2} /> 수정
                </Button>
                <Button
                  size="sm"
                  variant="danger-tint"
                  onClick={() => setConfirmingDelete(true)}
                  disabled={deleteLoading}
                  className="min-h-11 lg:min-h-0 flex items-center gap-1"
                >
                  <Trash2 size={12} strokeWidth={2} /> 삭제
                </Button>
              </div>
            )}
          </div>
          {/* 휴일근무는 평일 근무와 달리 결재가 필요하다. 평일과 같은 폼이라 모르고 저장하기 쉬워 미리 알린다.
              그날의 휴일근무 결재 요청을 조회해서, 요청이 없거나 반려됐으면 주의(주황)를 유지하고 요청하기 링크를 준다.
              대기·승인이면 상태만 중립 톤으로 알린다. 조회 전·실패면 예전처럼 확인을 권한다. */}
          {holidaySelected && !isAnnualVacation && !dayLoadError && (() => {
            const requestHref = `/approval?new=holiday&date=${selectedDateKey}`
            const settled = holidayRequestStatus === 'pending' || holidayRequestStatus === 'approved'
            const notice =
              holidayRequestStatus === 'approved'
                ? { text: '휴일근무 결재가 승인됐어요.', href: '/approval', link: '결재 보기' }
                : holidayRequestStatus === 'pending'
                  ? { text: '휴일근무 결재를 요청했어요. 승인을 기다리는 중이에요.', href: '/approval', link: '결재 보기' }
                  : holidayRequestStatus === 'rejected'
                    ? { text: '휴일근무 결재가 반려됐어요. 다시 요청해 주세요.', href: requestHref, link: '휴일근무 결재 요청하기' }
                    : holidayRequestStatus === null
                      ? {
                          text: hasSavedLog
                            ? '휴일근무로 저장했어요. 아직 휴일근무 결재 요청이 없어요.'
                            : '휴일이에요. 휴일근무는 결재가 필요해요.',
                          href: requestHref,
                          link: '휴일근무 결재 요청하기',
                        }
                      : hasSavedLog
                        ? { text: '휴일근무로 저장했어요. 휴일근무 결재를 요청했는지 확인해 주세요.', href: '/approval', link: '결재 화면으로' }
                        : { text: '휴일이에요. 휴일근무는 결재가 필요해요.', href: requestHref, link: '휴일근무 결재 요청하기' }
            return (
              <div
                role="note"
                // 테두리 없이 바탕색만 둔다(카드 안의 또 다른 카드처럼 보이지 않게)
                className={`mb-4 flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm ${
                  settled
                    ? 'bg-gray-50 text-gray-700 dark:bg-zinc-900 dark:text-zinc-300'
                    : 'bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-200'
                }`}
              >
                {holidayRequestStatus === 'approved' ? (
                  <Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-green-700 dark:text-green-400" />
                ) : (
                  <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                )}
                <p className="break-keep">
                  {notice.text}{' '}
                  <Link href={notice.href} onClick={guardLeave} className="font-semibold underline underline-offset-2">
                    {notice.link}
                  </Link>
                </p>
              </div>
            )
          })()}
          {dayLoadError && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-red-50 dark:bg-red-950/40 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"
            >
              <span className="break-keep">이 날의 기록을 불러오지 못했어요. 잘못 덮어쓰지 않도록 입력을 잠가 두었어요.</span>
              <Button size="sm" variant="secondary" onClick={() => loadDay(selectedDate)} className="shrink-0">
                다시 시도
              </Button>
            </div>
          )}
          {isAnnualVacation && vacation ? (
            <div className="rounded-lg bg-orange-50 dark:bg-orange-500/10 px-4 py-6 text-center">
              <p className="font-medium text-orange-800 dark:text-orange-200">
                {withRo(VACATION_TYPE_LABEL[vacation as VacationType])} 등록된 날이에요
              </p>
              <p className="mt-1 text-sm text-gray-600 dark:text-zinc-400">
                근무시간은 입력하지 않아요. 휴가를 취소하면 다시 입력할 수 있어요.
              </p>
            </div>
          ) : showSummary ? (
            <DaySummary
              startTime={startTime}
              endTime={endTime}
              isNextDay={isNextDay}
              breakMinutes={breakMinutes}
              totalHours={calcCurrentTotalHours()}
              matters={matters}
              memo={memo}
            />
          ) : (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault()
              if (!workInputDisabled && !loading) handleSave()
            }}
            // Ctrl/⌘+Enter로 어느 칸(select 포함)에서든 저장한다. 매일 반복하는 입력이라 손을 떼지 않게.
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.nativeEvent.isComposing) return
              e.preventDefault()
              if (!workInputDisabled && !loading) handleSave()
            }}
            aria-keyshortcuts="Control+Enter Meta+Enter"
          >
            <div ref={formTopRef} aria-hidden="true" className="h-0 mb-0!" />
            {/* 미리 채운 값이 저장된 기록처럼 보이면 저장하지 않고 넘어가기 쉽다. 출처와 저장 전임을 밝힌다. */}
            {prefilledFrom && !workInputDisabled && (
              <div className="flex items-center justify-between gap-3 rounded-lg bg-brand-50 dark:bg-brand-500/10 px-3 py-2.5 text-sm text-brand-800 dark:text-brand-200">
                <p className="break-keep">
                  {dayjs(prefilledFrom).format('M월 D일')} 기록을 불러왔어요. 확인하고 저장해 주세요.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="shrink-0"
                  onClick={() => {
                    clearWorkForm()
                    focusField('start-time')
                  }}
                >
                  비우기
                </Button>
              </div>
            )}

            {/* 출근 · 퇴근 · 휴게시간: 총 근무시간을 함께 정하는 값이라 한 묶음으로 둔다.
                모바일은 출근/퇴근 2열 + 휴게 한 줄, PC는 세 칸을 한 줄에. */}
            {/* 미리 채우기가 없는 날(휴일·첫 사용·비운 뒤)에 select 4번 대신 한 번에 채운다(시간 입력은 select 유지).
                레이블 줄에 두면 옆 "퇴근" 레이블과 붙어 읽혀서, 출퇴근 묶음 위에 따로 둔다. */}
            {!workInputDisabled && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-600 dark:text-zinc-400">빠른 입력</span>
                <button
                  type="button"
                  onClick={() => applyTimes({ start: '09:00', end: '18:00', nextDay: false })}
                  aria-label="출퇴근을 09:00부터 18:00으로 채우기"
                  className={`${MINI_BUTTON_CLASS} ${MINI_BUTTON_OFF} tabular-nums before:-inset-y-2.5 before:-inset-x-1`}
                >
                  09:00–18:00
                </button>
              </div>
            )}
            {/* PC는 세 칸이 한 줄이라, 퇴근 줄 오른쪽 끝의 "익일"이 옆 "휴게시간" 레이블과 붙어 읽히지 않게 열 간격을 넓힌다 */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-4 lg:gap-x-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem]">
              <div className="min-w-0">
                <div className="h-6 flex items-center">
                  <span className={FIELD_LABEL_CLASS}>출근</span>
                </div>
                <TimeSelect
                  id="start-time"
                  label="출근"
                  value={startTime}
                  onChange={(t) => applyTimes({ start: t })}
                  disabled={workInputDisabled}
                  invalid={startError}
                  describedBy="start-time-error"
                />
                {startError && (
                  <p id="start-time-error" className={FIELD_ERROR_CLASS}>
                    출근 시간을 선택해 주세요.
                  </p>
                )}
              </div>

              <div className="min-w-0">
                {/* 익일은 퇴근 시각에 붙는 속성이라 퇴근 레이블 줄 오른쪽에 둔다 (좁은 화면에서 줄 밖으로 밀리지 않게) */}
                <div className="h-6 flex items-center justify-between gap-2">
                  <span className={FIELD_LABEL_CLASS}>퇴근</span>
                  {!workInputDisabled && (
                    <button
                      type="button"
                      aria-pressed={isNextDay}
                      onClick={() => applyTimes({ nextDay: !isNextDay })}
                      // 보이는 크기는 레이블 줄(24px)에 맞추고, 누르는 영역만 위로 넓혀 44px로 만든다
                      // (아래로 넓히면 바로 밑 퇴근 select를 누를 때 익일이 눌린다)
                      className={`${MINI_BUTTON_CLASS} before:-top-3.5 before:-bottom-1.5 before:-inset-x-1 ${
                        isNextDay ? MINI_BUTTON_ON : MINI_BUTTON_OFF
                      }`}
                    >
                      {isNextDay && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
                      익일
                    </button>
                  )}
                </div>
                <TimeSelect
                  id="end-time"
                  label="퇴근"
                  value={endTime}
                  onChange={(t) => applyTimes({ end: t })}
                  disabled={workInputDisabled}
                  invalid={endError}
                  describedBy={endTime ? 'time-range-error' : 'end-time-error'}
                />
                {showTimeErrors && !endTime && (
                  <p id="end-time-error" className={FIELD_ERROR_CLASS}>
                    퇴근 시간을 선택해 주세요.
                  </p>
                )}
              </div>

              <label className="col-span-2 lg:col-span-1 min-w-0 block">
                <span className="h-6 flex items-center">
                  <span className={FIELD_LABEL_CLASS}>휴게시간 (분)</span>
                </span>
                <input
                  id="break-minutes"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={720}
                  step={5}
                  value={breakMinutes}
                  onChange={(e) => applyTimes({ breakMin: e.target.value })}
                  disabled={workInputDisabled}
                  aria-invalid={breakError || undefined}
                  aria-describedby={breakError ? 'break-minutes-error' : undefined}
                  className={`${FIELD_CLASS} mt-1.5 w-full lg:text-right tabular-nums`}
                />
                {breakError && (
                  <span id="break-minutes-error" className={`block ${FIELD_ERROR_CLASS}`}>
                    0~720분 사이로 입력해 주세요.
                  </span>
                )}
              </label>
            </div>

            {/* 저장 전에는 주의(주황)로 미리 알리고, 저장이 이 이유로 막힌 뒤에는 오류(빨강)로 바꾼다 */}
            {!workInputDisabled && startTime && endTime && (timeRangeError || currentTotal > 16) && (
              <p
                id="time-range-error"
                className={`-mt-2 text-sm ${
                  showTimeErrors && timeRangeError
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-orange-700 dark:text-orange-300'
                }`}
              >
                {timeRangeError ??
                  `근무시간이 ${formatHours(currentTotal)}으로 계산됐어요. 출퇴근 시간과 익일 설정을 확인해 주세요.`}
              </p>
            )}

            <WorkMattersEditor
              entries={matters}
              onChange={setMatters}
              // 휴게시간이 올바르지 않으면 합계를 판정하지 않는다(맞음·부족 표시가 저장 결과와 어긋나지 않게)
              totalHours={breakInvalid ? 0 : calcCurrentTotalHours()}
              disabled={workInputDisabled}
              showErrors={showMatterErrors}
            />

            {/* 메모는 이 화면의 기록 요약에만 보인다. 어디에 쓰이는지 몰라 망설이지 않게 선택·용도를 밝힌다 */}
            <label className="block">
              <span className={FIELD_LABEL_CLASS}>
                메모 <span className="font-normal text-gray-500 dark:text-zinc-400">(선택)</span>
              </span>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                disabled={workInputDisabled}
                aria-describedby="memo-hint"
                className={`${FIELD_CLASS} mt-1.5 w-full`}
              />
              <span id="memo-hint" className="mt-1 block text-xs text-gray-600 dark:text-zinc-400">
                나만 보는 메모예요. 리포트·엑셀에는 들어가지 않아요.
              </span>
            </label>

            {!workInputDisabled && (
              // 모바일에서는 저장이 화면 맨 아래로 밀리므로, 입력 카드가 보이는 동안 하단 탭 바로 위에 붙여 둔다.
              // 뒤로 지나가는 내용이 비치지 않게 카드와 같은 바탕을 깐다. PC(lg)는 원래 자리.
              <div className={`${stickSaveBar ? 'sticky' : 'relative'} bottom-20 md:bottom-4 lg:static z-10 -mx-4 sm:-mx-5 px-4 sm:px-5 py-2 -my-2 bg-white dark:bg-zinc-800 lg:mx-0 lg:px-0 lg:py-0 lg:my-0 lg:bg-transparent lg:dark:bg-transparent`}>
                {/* 모바일에서 저장 바가 붙어 있으면 바로 위 공수 합계 줄이 바에 가려진다. 바 안에 요약을 한 줄 둔다. */}
                {/* 출퇴근을 넣기 전에는 총 근무가 없으니, 잘린 합계 줄 대신 짧게 무엇이 필요한지만 보인다 */}
                {stickSaveBar && sumLineHidden && (
                  <p className="lg:hidden mb-1.5 text-xs tabular-nums text-gray-600 dark:text-zinc-400" aria-hidden="true">
                    공수 합계 {formatHours(matters.reduce((acc, m) => acc + (parseFloat(m.hours) || 0), 0))}
                    {!breakInvalid && currentTotal > 0 ? ` / 총 근무 ${formatHours(currentTotal)}` : ' · 출퇴근을 넣으면 비교해요'}
                  </p>
                )}
                {saveError && (
                  <p
                    id="save-error"
                    role="alert"
                    tabIndex={-1}
                    className="mb-2 text-sm break-keep text-red-600 outline-none dark:text-red-400"
                  >
                    {saveError}
                  </p>
                )}
                <div className="flex gap-2">
                  {hasSavedLog && (
                    // 수정을 시작했다가 그만둘 때: 저장된 값으로 되돌리고 다시 잠근다
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => loadDay(selectedDate)}
                      disabled={loading}
                      className="shrink-0 py-3 lg:py-2"
                    >
                      취소
                    </Button>
                  )}
                  <Button type="submit" loading={loading} fullWidth className="py-3 lg:py-2">
                    저장
                  </Button>
                </div>
                {/* 단축키를 화면에서 배울 수 있게(PC만). 모바일은 키보드 단축키가 없다. */}
                <p className="hidden lg:block mt-1.5 text-right text-xs text-gray-500 dark:text-zinc-400" aria-hidden="true">
                  <kbd className="rounded border border-gray-300 px-1 font-sans dark:border-zinc-600">
                    {isMac ? '⌘' : 'Ctrl'}
                  </kbd>{' '}
                  +{' '}
                  <kbd className="rounded border border-gray-300 px-1 font-sans dark:border-zinc-600">Enter</kbd>로 저장
                </p>
              </div>
            )}
          </form>
          )}

          {/* 출장 정산 바로가기 — 입력은 출장 정산 페이지에서 한다 (출근하지 않은 날도 입력 가능).
              별도 카드로 두면 입력 카드와 같은 무게가 돼서, 입력 카드 하단의 보조 줄로 둔다. */}
          <Link
            href={`/settlement?date=${dayjs(selectedDate).format('YYYY-MM-DD')}`}
            onClick={guardLeave}
            className="mt-5 -mx-4 sm:-mx-5 -mb-4 sm:-mb-5 px-4 sm:px-5 py-3.5 flex items-center justify-between border-t border-gray-100 dark:border-zinc-700 rounded-b-lg text-sm text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-700/60 transition"
          >
            <span>{dayjs(selectedDate).format('M월 D일')} 출장 정산 입력</span>
            <ChevronRight size={16} className="text-gray-500 dark:text-zinc-400" />
          </Link>
        </section>

        {user && isDesktop === false && (
          <VacationStatusCard userId={user.id} refreshKey={vacation} onLinkClick={guardLeave} />
        )}

        {/* 주간 합산 */}
        <div className={`${PANEL_CLASS} p-4 mb-8`}>
          <div className="flex items-center gap-1 mb-3">
            <h2 className="font-semibold flex-1 dark:text-white">주간 근무시간</h2>
            {/* 달력과 같은 화살표 버튼을 쓴다 (◀▶ 기호를 따로 쓰지 않는다) */}
            <button
              type="button"
              onClick={() => setViewedWeek(dayjs(viewedWeek).subtract(1, 'week').toDate())}
              aria-label="이전 주"
              className={ICON_BUTTON_CLASS}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-medium tabular-nums text-gray-700 dark:text-zinc-300">
              {dayjs(viewedWeek).startOf('isoWeek').format('M/D')} ~{' '}
              {dayjs(viewedWeek).endOf('isoWeek').format('M/D')}
            </span>
            <button
              type="button"
              onClick={() => setViewedWeek(dayjs(viewedWeek).add(1, 'week').toDate())}
              aria-label="다음 주"
              className={ICON_BUTTON_CLASS}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          {/* 파스텔 타일 세 개 대신, 같은 화면의 휴가 현황과 같은 3칸 구분선 요약을 쓴다.
              이 주에 근무가 하나도 없으면 "0시간" 세 개 대신 한 줄로 줄인다(아래 빈 날 줄이 실제로 필요한 정보다). */}
          {totalWeeklyHours === 0 && !weeklyError ? (
            <p className="mb-3 text-sm text-gray-600 dark:text-zinc-400">
              {/* 끝난 주에 "아직"은 맞지 않으므로 이번 주(또는 앞으로 올 주)만 "아직"이라고 한다 */}
              {dayjs(viewedWeek).endOf('isoWeek').isBefore(dayjs(), 'day')
                ? '이 주에 기록한 근무가 없어요.'
                : '이 주 근무시간은 아직 0시간이에요.'}
            </p>
          ) : (
          <div className="grid grid-cols-3 divide-x divide-gray-100 dark:divide-zinc-700 mb-3 py-1">
            <div className="text-center">
              <p className="text-xs text-gray-600 dark:text-zinc-400 mb-1">전체</p>
              <p className="text-lg font-semibold tabular-nums dark:text-white">
                {formatHours(totalWeeklyHours)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-600 dark:text-zinc-400 mb-1">평일</p>
              {/* 평일 근무는 보통의 값이라 신호색 없이 둔다(보라는 행동·선택 전용). 휴일 근무만 주의색 */}
              <p
                className={`text-lg font-semibold tabular-nums ${
                  weekdayHours > 0 ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-zinc-400'
                }`}
              >
                {formatHours(weekdayHours)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-600 dark:text-zinc-400 mb-1">휴일</p>
              <p
                className={`text-lg font-semibold tabular-nums ${
                  weekendHours > 0 ? 'text-orange-700 dark:text-orange-300' : 'text-gray-500 dark:text-zinc-400'
                }`}
              >
                {formatHours(weekendHours)}
              </p>
            </div>
          </div>
          )}
          {weeklyError ? (
            // 조회 실패를 "기록 없음"으로 보이면 이미 입력한 날을 다시 입력하게 된다. 실패를 그대로 알린다.
            <div role="alert" className="flex items-center justify-between gap-2 text-sm text-red-700 dark:text-red-300">
              <span className="break-keep">이 주 기록을 불러오지 못했어요.</span>
              <Button size="sm" variant="secondary" onClick={() => fetchWeeklyLogs()} className="shrink-0">
                다시 시도
              </Button>
            </div>
          ) : weekRows.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-zinc-400">이 주 기록이 없어요.</p>
          ) : (
            // 모든 줄을 눌러 그 날로 간다(예전에는 기록 없는 줄만 눌렸다). 지금 보고 있는 날짜 줄은 표시한다.
            <>
            {visibleWeekRows.map((row) => {
              const isSelectedRow = row.date === dayjs(selectedDate).format('YYYY-MM-DD')
              return (
                <button
                  key={row.date}
                  type="button"
                  onClick={() => goToDate(dayjs(row.date).toDate(), { reveal: true })}
                  aria-current={isSelectedRow ? 'date' : undefined}
                  className={`grid w-[calc(100%+1rem)] grid-cols-[1fr_auto_1fr] items-center gap-2 -mx-2 px-2 text-sm py-2 border-b border-gray-100 last:border-b-0 dark:border-zinc-700 text-left rounded-md transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
                    isSelectedRow
                      ? 'bg-brand-50 dark:bg-brand-500/10'
                      : 'hover:bg-gray-50 dark:hover:bg-zinc-700/50'
                  }`}
                >
                  {row.log ? (
                    <>
                      <span className="tabular-nums dark:text-zinc-300">{dayjs(row.date).format('M/D (ddd)')}</span>
                      {/* 가운데 출퇴근 시간은 고정폭 + 가운데 정렬이라 근무시간 글자 수와 무관하게 위치가 같다. */}
                      <span className="w-[8.5rem] text-center tabular-nums dark:text-zinc-300">
                        {row.log.start_time?.slice(0, 5)} ~ {row.log.end_time?.slice(0, 5)}
                      </span>
                      <span className="font-semibold text-right tabular-nums dark:text-zinc-200">
                        {formatHours(calcWorkHours(row.log))}
                      </span>
                    </>
                  ) : (
                    // 지난 평일인데 기록이 없는 날
                    <>
                      <span className="tabular-nums text-gray-600 dark:text-zinc-400">
                        {dayjs(row.date).format('M/D (ddd)')}
                      </span>
                      <span className="w-[8.5rem] text-center text-gray-600 dark:text-zinc-400">기록 없음</span>
                      {/* 지금 보고 있는 날짜면 이미 입력 중이라 "입력하기"를 다시 권하지 않는다 */}
                      {/* 반복되는 줄이라 보라 대신 회색 + 화살표로 둔다(보라는 행동 하나에만) */}
                      <span className="inline-flex items-center justify-end gap-0.5 text-right font-medium text-gray-600 dark:text-zinc-400">
                        {isSelectedRow ? '입력 중' : '입력하기'}
                        {!isSelectedRow && <ChevronRight size={14} aria-hidden="true" />}
                      </span>
                    </>
                  )}
                </button>
              )
            })}
            {/* 빈 날이 3일 이상이면 같은 무게의 줄을 반복하지 않고, 몇 날인지와 날짜만 한 줄로 요약한다 */}
            {collapsibleEmpty && (
              <button
                type="button"
                onClick={() => setShowEmptyRows((v) => !v)}
                aria-expanded={showEmptyRows}
                className="mt-1 flex w-[calc(100%+1rem)] items-center justify-between gap-2 -mx-2 px-2 py-2 text-left text-sm rounded-md text-gray-600 hover:bg-gray-50 dark:text-zinc-400 dark:hover:bg-zinc-700/50 transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
              >
                <span className="min-w-0 break-keep">
                  {showEmptyRows ? (
                    '기록 없는 날 접기'
                  ) : (
                    <>
                      기록 없는 평일 <span className="font-semibold text-gray-900 dark:text-zinc-100">{hiddenEmptyRows.length}일</span>
                      <span className="tabular-nums">
                        {' '}
                        ·{' '}
                        {hiddenEmptyRows
                          .map((row) => dayjs(row.date).format('M/D') + (row.date === selectedDateStr ? '(입력 중)' : ''))
                          .join(', ')}
                      </span>
                    </>
                  )}
                </span>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`shrink-0 transition-transform duration-150 ${showEmptyRows ? 'rotate-180' : ''}`}
                />
              </button>
            )}
            </>
          )}
        </div>

        </div>
        </div>

        {/* 화면 낭독기 알림용 영역은 늘 그려 두고 글자만 바꾼다. 알림과 함께 새로 생긴 영역은
            일부 화면 낭독기(NVDA + Chrome 등)가 읽지 않는다. 실패는 바로(assertive), 성공은 하던 일을 끊지 않게(polite). */}
        <div className="sr-only" role="status" aria-live="polite">
          {toast?.type === 'success' ? toast.text : ''}
        </div>
        <div className="sr-only" role="alert" aria-live="assertive">
          {toast?.type === 'error' ? toast.text : ''}
        </div>
        {toast && (
          <div
            key={toast.id}
            data-toast={toast.type}
            // 모바일: 저장 실패 문구가 있으면 그 문구를 덮지 않게 화면 위쪽에, 저장 바가 붙어 있으면 그 위,
            // 아니면 하단 탭 바로 위에 띄운다
            className={`fixed ${
              saveError ? 'top-14 md:top-auto' : stickSaveBar ? 'bottom-[9.5rem]' : 'bottom-24'
            } md:bottom-20 lg:bottom-8 left-1/2 md:left-[calc(50%+8rem)] -translate-x-1/2 z-[100] ${
              toast.action ? 'pointer-events-auto' : 'pointer-events-none'
            } w-max flex items-center gap-2.5 max-w-[calc(100vw-2rem)] md:max-w-[calc(100vw-18rem)] bg-gray-700 dark:bg-zinc-600 shadow-lg rounded-full pl-2 pr-4 py-2`}
            // 되돌리기·다시 시도 같은 행동이 있으면, 마우스를 올리거나 키보드로 들어온 동안은 사라지지 않게 한다
            onMouseEnter={() => toast.action && pauseToast()}
            onMouseLeave={() => toast.action && resumeToast()}
            onFocus={() => toast.action && pauseToast()}
            onBlur={() => toast.action && resumeToast()}
            // 터치 화면은 마우스 올리기가 없으므로, 알림을 누르고 있는 동안 멈추고 손을 떼면 다시 센다
            onTouchStart={() => toast.action && pauseToast()}
            onTouchEnd={() => toast.action && resumeToast()}
          >
            <span
              className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-white ${
                toast.type === 'success' ? 'bg-green-700' : 'bg-red-600'
              }`}
            >
              {toast.type === 'success' ? (
                <Check size={14} strokeWidth={3} />
              ) : (
                <X size={14} strokeWidth={3} />
              )}
            </span>
            <span className="text-sm text-white break-keep">{toast.text}</span>
            {toast.action && (
              <button
                type="button"
                onClick={toast.action.onClick}
                className="shrink-0 -my-2 -mr-2 min-h-11 px-2 text-sm font-semibold text-brand-200 underline underline-offset-2 hover:text-white"
              >
                {toast.action.label}
              </button>
            )}
            {toast.action && (
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="알림 닫기"
                className="shrink-0 -my-2 -mr-2 flex size-8 items-center justify-center rounded-full text-gray-300 hover:text-white"
              >
                <X size={14} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <ConfirmDialog
          open={pendingVacation !== null}
          tone="danger"
          busy={vacationLoading}
          title={pendingVacation ? `${withRo(VACATION_TYPE_LABEL[pendingVacation])} 바꿀까요?` : ''}
          description={`${dayjs(selectedDate).format('M월 D일')}에 저장된 ${[
            hasSavedLog ? `근무기록(${formatHours(calcCurrentTotalHours())})` : null,
            isRemote ? '원격근무 등록' : null,
          ]
            .filter(Boolean)
            .join('과 ')}이 함께 삭제돼요.`}
          confirmLabel={pendingVacation ? `${VACATION_TYPE_LABEL[pendingVacation]} 등록` : '등록'}
          onCancel={() => setPendingVacation(null)}
          onConfirm={() => {
            const type = pendingVacation
            setPendingVacation(null)
            if (type) handleVacation(type)
          }}
        />

        <ConfirmDialog
          open={pendingNav !== null || pendingLeave !== null}
          title="저장하지 않은 변경이 있어요"
          description={`${dayjs(selectedDate).format('M월 D일')} 입력을 저장하지 않고 ${
            pendingNav ? `${dayjs(pendingNav.date).format('M월 D일')}로 옮기면` : leaveDestination(pendingLeave)
          } 입력한 내용이 사라져요.`}
          cancelLabel="계속 입력"
          // 저장하고 가는 길을 주 버튼으로 둔다. 버리는 선택은 위험 보조 버튼.
          confirmLabel={pendingLeave === '/login' ? '저장하고 로그아웃' : '저장하고 이동'}
          busy={loading}
          onCancel={() => {
            setPendingNav(null)
            setPendingLeave(null)
            pendingProceed.current = null
          }}
          onConfirm={async () => {
            const saved = await handleSave()
            // 저장이 막히면(검증 오류·실패) 이동하지 않고 오류를 보여 준다
            if (!saved) {
              setPendingNav(null)
              setPendingLeave(null)
              pendingProceed.current = null
              return
            }
            proceedPendingLeave()
          }}
          alternative={{
            label: pendingLeave === '/login' ? '저장하지 않고 로그아웃' : '저장하지 않고 이동',
            onClick: proceedPendingLeave,
          }}
        />

        <ConfirmDialog
          open={confirmingDelete}
          tone="danger"
          busy={deleteLoading}
          title="이 날의 근무기록을 삭제할까요?"
          description={`${dayjs(selectedDate).format('YYYY년 M월 D일')}의 근무 시간과 안건별 공수가 함께 삭제돼요.`}
          confirmLabel="삭제"
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() => {
            setConfirmingDelete(false)
            handleDelete()
          }}
        />
      </div>
    </div>
  )
}
