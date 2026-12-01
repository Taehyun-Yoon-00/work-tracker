'use client'

import { useEffect, useRef, useState } from 'react'
import { supabase } from './lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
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
import { calcWorkHours, sumWorkHours } from './lib/workTime'
import WorkMattersEditor, {
  MatterEntry,
  WorkCategory,
  emptyMatterEntry,
} from './components/worklog/WorkMattersEditor'
import { recordMatterUsage } from './lib/matterHistory'
import ConfirmDialog from './components/ui/ConfirmDialog'
import Button from './components/ui/Button'
import StatCard from './components/ui/StatCard'
import { Pencil, Trash2, Check, X, ChevronLeft, ChevronRight } from 'lucide-react'

export default function Home() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [selectedDate, setSelectedDate] = useState<Date>(new Date())
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [breakMinutes, setBreakMinutes] = useState('60')
  const [memo, setMemo] = useState('')
  const [matters, setMatters] = useState<MatterEntry[]>([emptyMatterEntry()])
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string; id: number } | null>(
    null
  )
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showToast = (type: 'success' | 'error', text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ type, text, id: Date.now() })
    toastTimer.current = setTimeout(() => setToast(null), 2000)
  }
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    },
    []
  )
  const [weeklyLogs, setWeeklyLogs] = useState<any[]>([])
  const [vacation, setVacation] = useState<string | null>(null)
  const [vacationLoading, setVacationLoading] = useState(false)
  const [isLocked, setIsLocked] = useState(false)
  const [monthlyLogs, setMonthlyLogs] = useState<any[]>([])
  const [commutePlan, setCommutePlan] = useState<string | null>(null)
  const [isRemote, setIsRemote] = useState(false)
  const [remoteLoading, setRemoteLoading] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [monthlyVacations, setMonthlyVacations] = useState<any[]>([])
  const [monthlyRemoteWorks, setMonthlyRemoteWorks] = useState<any[]>([])
  const [isNextDay, setIsNextDay] = useState(false)
  const [substituteHolidays, setSubstituteHolidays] = useState<string[]>([])
  const [viewedWeek, setViewedWeek] = useState<Date>(new Date())
  const [monthPickerOpen, setMonthPickerOpen] = useState(false)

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

  useEffect(() => {
    if (user) {
      fetchMonthlyLogs()
      fetchMonthlyVacations()
      fetchMonthlyRemoteWorks()
      fetchMonthCommutePlans()
      fetchVacation(selectedDate)
      fetchDayLog(selectedDate)
      fetchRemote(selectedDate)
    }
  }, [user, selectedDate])

  useEffect(() => {
    if (user) fetchWeeklyLogs()
  }, [user, viewedWeek])

  // 날짜를 클릭하면 보고 있는 주간도 그 날짜의 주로 동기화
  useEffect(() => {
    setViewedWeek(selectedDate)
  }, [selectedDate])

  const fetchWeeklyLogs = async () => {
    const startOfWeek = dayjs(viewedWeek).startOf('isoWeek').format('YYYY-MM-DD')
    const endOfWeek = dayjs(viewedWeek).endOf('isoWeek').format('YYYY-MM-DD')

    const { data } = await supabase
      .from('work_logs')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', startOfWeek)
      .lte('date', endOfWeek)
      .order('date', { ascending: true })

    if (data) setWeeklyLogs(data)
  }
  const fetchMonthlyLogs = async () => {
    const startOfMonth = dayjs(selectedDate).startOf('month').format('YYYY-MM-DD')
    const endOfMonth = dayjs(selectedDate).endOf('month').format('YYYY-MM-DD')

    const { data } = await supabase
      .from('work_logs')
      .select('date')
      .eq('user_id', user.id)
      .gte('date', startOfMonth)
      .lte('date', endOfMonth)

    if (data) setMonthlyLogs(data)
  }

  const fetchMonthlyVacations = async () => {
    const startOfMonth = dayjs(selectedDate).startOf('month').format('YYYY-MM-DD')
    const endOfMonth = dayjs(selectedDate).endOf('month').format('YYYY-MM-DD')
    const { data } = await supabase
      .from('vacations')
      .select('date, type')
      .eq('user_id', user.id)
      .gte('date', startOfMonth)
      .lte('date', endOfMonth)
    if (data) setMonthlyVacations(data)
  }

  const fetchMonthlyRemoteWorks = async () => {
    const startOfMonth = dayjs(selectedDate).startOf('month').format('YYYY-MM-DD')
    const endOfMonth = dayjs(selectedDate).endOf('month').format('YYYY-MM-DD')
    const { data } = await supabase
      .from('remote_works')
      .select('date')
      .eq('user_id', user.id)
      .gte('date', startOfMonth)
      .lte('date', endOfMonth)

    if (data) setMonthlyRemoteWorks(data)
  }

  const loadSubstituteHolidays = async () => {
    setSubstituteHolidays(await fetchSubstituteHolidays())
  }

  const fetchCommutePlan = async () => {
    const weekStart = dayjs(selectedDate).startOf('isoWeek').format('YYYY-MM-DD')
    const { data } = await supabase
      .from('commute_plans')
      .select('commute_time')
      .eq('user_id', user.id)
      .eq('week_start', weekStart)
      .single()
    setCommutePlan(data?.commute_time || null)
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

  const fetchDayLog = async (date: Date) => {
    const { data } = await supabase
      .from('work_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', dayjs(date).format('YYYY-MM-DD'))
      .single()

    if (data) {
      setStartTime(data.start_time.slice(0, 5))
      setEndTime(data.end_time.slice(0, 5))
      setBreakMinutes(String(data.break_minutes))
      setMemo(data.memo || '')
      setIsLocked(true)
      setIsNextDay(data.is_next_day || false)
      setMatters(await fetchMattersFor(data.id))
    } else {
      // 기록이 없으면 가장 최근에 "저장"한 기록을 기본값으로 채워줌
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

      if (lastLog) {
        setStartTime(lastLog.start_time.slice(0, 5))
        setEndTime(lastLog.end_time.slice(0, 5))
        setBreakMinutes(String(lastLog.break_minutes))
        setMemo(lastLog.memo || '')
        setIsNextDay(lastLog.is_next_day || false)
        // 안건 세부 내용은 이어서 쓰되, key/시간은 새 항목으로 취급(그대로 저장 안 되게)
        const carried = await fetchMattersFor(lastLog.id)
        setMatters(carried.map((m) => ({ ...m, key: Math.random().toString(36).slice(2) })))
      } else {
        setStartTime('')
        setEndTime('')
        setBreakMinutes('60')
        setMemo('')
        setIsNextDay(false)
        setMatters([emptyMatterEntry()])
      }
      setIsLocked(false)
    }
  }

  const fetchVacation = async (date: Date) => {
    const { data } = await supabase
      .from('vacations')
      .select('type')
      .eq('user_id', user.id)
      .eq('date', dayjs(date).format('YYYY-MM-DD'))
      .single()
    setVacation(data?.type || null)
  }
  const fetchRemote = async (date: Date) => {
    const { data } = await supabase
      .from('remote_works')
      .select('id')
      .eq('user_id', user.id)
      .eq('date', dayjs(date).format('YYYY-MM-DD'))
      .single()
    setIsRemote(!!data)
  }

  const isAnnualVacation = vacation === 'annual' || vacation === 'special'

  const handleRemote = async () => {
    if (isAnnualVacation) return
    setRemoteLoading(true)
    if (isRemote) {
      await supabase
        .from('remote_works')
        .delete()
        .eq('user_id', user.id)
        .eq('date', dayjs(selectedDate).format('YYYY-MM-DD'))
      setIsRemote(false)
    } else {
      await supabase.from('remote_works').upsert(
        {
          user_id: user.id,
          date: dayjs(selectedDate).format('YYYY-MM-DD'),
        },
        { onConflict: 'user_id,date' }
      )
      setIsRemote(true)
    }
    fetchMonthlyRemoteWorks()
    setRemoteLoading(false)
  }

  const handleVacation = async (type: string) => {
    setVacationLoading(true)
    if (vacation === type) {
      // 같은 버튼 누르면 취소
      await supabase
        .from('vacations')
        .delete()
        .eq('user_id', user.id)
        .eq('date', dayjs(selectedDate).format('YYYY-MM-DD'))
      setVacation(null)
    } else {
      await supabase.from('vacations').upsert(
        {
          user_id: user.id,
          date: dayjs(selectedDate).format('YYYY-MM-DD'),
          type,
        },
        { onConflict: 'user_id,date' }
      )
      setVacation(type)

      // 연차/특휴일에는 근무 기록을 남길 수 없도록 기존 기록도 함께 지운다.
      if (type === 'annual' || type === 'special') {
        await supabase
          .from('work_logs')
          .delete()
          .eq('user_id', user.id)
          .eq('date', dayjs(selectedDate).format('YYYY-MM-DD'))
        setStartTime('')
        setEndTime('')
        setBreakMinutes('60')
        setMemo('')
        setIsNextDay(false)
        setMatters([emptyMatterEntry()])
        setIsLocked(false)
        fetchWeeklyLogs()
        fetchMonthlyLogs()

        // 연차/특휴일에는 원격근무도 함께 둘 수 없으므로 이미 선택돼 있었다면 해제한다.
        if (isRemote) {
          await supabase
            .from('remote_works')
            .delete()
            .eq('user_id', user.id)
            .eq('date', dayjs(selectedDate).format('YYYY-MM-DD'))
          setIsRemote(false)
          fetchMonthlyRemoteWorks()
        }
      }
    }
    setVacationLoading(false)
  }

  const workInputDisabled = isLocked || isAnnualVacation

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
    const [sh, sm] = start.split(':')
    const [eh, em] = end.split(':')
    if (!sh || !sm || !eh || !em) return
    const total = calcWorkHours({
      start_time: start,
      end_time: end,
      break_minutes: parseInt(brk) || 0,
      is_next_day: nextDay,
    })
    if (total > 0) setMatters([{ ...matters[0], hours: String(total) }])
  }

  const handleSave = async () => {
    if (isAnnualVacation) {
      showToast('error', '연차인 날은 근무 입력을 저장할 수 없어요.')
      return
    }
    if (!startTime || !endTime) {
      showToast('error', '출근/퇴근 시간을 입력해주세요.')
      return
    }
    if (matters.length === 0) {
      showToast('error', '안건을 1개 이상 추가해주세요.')
      return
    }
    for (const m of matters) {
      if (!m.hours || parseFloat(m.hours) <= 0) {
        showToast('error', '모든 안건에 시간을 입력해주세요.')
        return
      }
      if (m.category === '청구안건' && !m.matter.content && !m.matter.place) {
        showToast('error', '청구 안건의 장소 또는 내용을 입력해주세요.')
        return
      }
    }
    const sumHours = matters.reduce((acc, m) => acc + (parseFloat(m.hours) || 0), 0)
    const total = calcCurrentTotalHours()
    if (Math.abs(total - sumHours) > 0.01) {
      showToast('error', '안건별 시간 합계가 총 근무시간과 일치하지 않아요.')
      return
    }

    setLoading(true)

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
      showToast('error', '저장 실패: ' + (error?.message || '알 수 없는 오류'))
      setLoading(false)
      return
    }

    // 기존 안건들을 지우고 지금 입력된 안건들로 교체
    await supabase.from('work_log_matters').delete().eq('work_log_id', savedLog.id)
    const { error: mattersError } = await supabase.from('work_log_matters').insert(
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
    )

    if (mattersError) {
      showToast('error', '저장 실패: ' + mattersError.message)
    } else {
      showToast('success', '저장 완료!')
      setIsLocked(true)
      fetchWeeklyLogs()
      matters.filter((m) => m.category === '청구안건').forEach((m) => recordMatterUsage(m.matter))
    }
    setLoading(false)
  }
  const handleDelete = async () => {
    setDeleteLoading(true)
    await supabase
      .from('work_logs')
      .delete()
      .eq('user_id', user.id)
      .eq('date', dayjs(selectedDate).format('YYYY-MM-DD'))
    setStartTime('')
    setEndTime('')
    setBreakMinutes('60')
    setMemo('')
    setIsLocked(false)
    setMatters([emptyMatterEntry()])
    fetchWeeklyLogs()
    fetchMonthlyLogs()
    setDeleteLoading(false)
  }
  const isHoliday = (date: Date) => isHolidayShared(date, substituteHolidays)
  // 달력 상단(‹ YYYY년 M월 ›)과 년/월 선택은 팀 달력(TeamMonthCalendar)과 같은 구성으로 직접 그린다.
  // 월을 옮기면 기존처럼 선택 날짜가 그 달 1일로 바뀌고, 달력은 선택 날짜의 달을 보여준다.
  const viewMonth = dayjs(selectedDate).startOf('month')
  const moveCalendarMonth = (target: dayjs.Dayjs) => setSelectedDate(target.startOf('month').toDate())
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

  const [weekPlans, setWeekPlans] = useState<{ [key: string]: string }>({})

  const fetchMonthCommutePlans = async () => {
    const { data } = await supabase
      .from('commute_plans')
      .select('week_number, commute_time')
      .eq('user_id', user.id)
    if (data) {
      const plans: { [key: string]: string } = {}
      data.forEach((d) => {
        plans[String(d.week_number)] = d.commute_time
      })
      setWeekPlans(plans)
    }
  }

  const handleCommutePlan = async (weekNumber: string, time: string) => {
    if (weekPlans[weekNumber] === time) {
      await supabase
        .from('commute_plans')
        .delete()
        .eq('user_id', user.id)
        .eq('week_number', parseInt(weekNumber))
      setWeekPlans((prev) => {
        const n = { ...prev }
        delete n[weekNumber]
        return n
      })
    } else {
      await supabase.from('commute_plans').upsert(
        {
          user_id: user.id,
          week_number: parseInt(weekNumber),
          commute_time: time,
        },
        { onConflict: 'user_id,week_number' }
      )
      setWeekPlans((prev) => ({ ...prev, [weekNumber]: time }))
    }
  }

  // 원격근무인 날은 날짜 숫자 아래에 점으로 표시 (위치/색은 globals.css의 .wt-remote-dot)
  const getTileContent = ({ date, view }: { date: Date; view: string }) => {
    if (view !== 'month') return null
    const dateStr = dayjs(date).format('YYYY-MM-DD')
    const isRemoteOnDate = monthlyRemoteWorks.some((remoteWork) => remoteWork.date === dateStr)
    return isRemoteOnDate ? <span className="wt-remote-dot" aria-hidden="true" /> : null
  }
  const calcHours = (log: any) => calcWorkHours(log).toFixed(2)

  const totalWeeklyHours = sumWorkHours(weeklyLogs)

  const weekdayHours = weeklyLogs
    .filter((log) => !isHoliday(new Date(log.date)))
    .reduce((acc, log) => acc + parseFloat(calcHours(log)), 0)

  const weekendHours = weeklyLogs
    .filter((log) => isHoliday(new Date(log.date)))
    .reduce((acc, log) => acc + parseFloat(calcHours(log)), 0)

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
      <div className="max-w-2xl mx-auto">
        {/* 헤더 */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-xl font-semibold dark:text-white">근무시간 기록</h1>
        </div>

        {/* 달력 */}
        <div className="bg-white dark:bg-zinc-800 rounded-lg border border-gray-200 dark:border-zinc-700 p-3 mb-4">
          <div className="flex items-start gap-2 w-full">
            <div className="min-w-0 w-[350px] max-w-full">
              {/* 월 이동 + 년/월 선택 (팀 캘린더와 같은 화살표 + 라벨 구성) */}
              <div className="flex items-center justify-center gap-1 mb-2 px-0.5">
                <button
                  type="button"
                  onClick={() => moveCalendarMonth(viewMonth.subtract(1, 'month'))}
                  className="w-9 h-9 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-700"
                  aria-label="이전 달"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMonthPickerOpen((open) => !open)}
                    className="px-2 py-1.5 rounded text-sm font-semibold dark:text-white hover:bg-gray-100 dark:hover:bg-zinc-700"
                  >
                    {viewMonth.format('YYYY년 M월')}
                  </button>
                  {monthPickerOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setMonthPickerOpen(false)} />
                      <div className="absolute z-20 top-full left-1/2 -translate-x-1/2 mt-1 flex gap-1.5 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg shadow-lg p-2">
                        <select
                          value={viewMonth.year()}
                          onChange={(e) => {
                            moveCalendarMonth(viewMonth.year(Number(e.target.value)))
                            setMonthPickerOpen(false)
                          }}
                          className="border rounded-lg px-2 py-1 text-sm dark:bg-zinc-700 dark:border-zinc-600 dark:text-zinc-200"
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
                            setMonthPickerOpen(false)
                          }}
                          className="border rounded-lg px-2 py-1 text-sm dark:bg-zinc-700 dark:border-zinc-600 dark:text-zinc-200"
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
                  className="w-9 h-9 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-700"
                  aria-label="다음 달"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              <Calendar
                onChange={(date) => setSelectedDate(date as Date)}
                onActiveStartDateChange={({ activeStartDate }) => {
                  if (activeStartDate) setSelectedDate(activeStartDate)
                }}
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

            {/* 주차별 출근예정 버튼 */}
            <div className="flex flex-col shrink-0 mt-[73px] sm:mt-[77px]">
              {(() => {
                const monthStart = dayjs(selectedDate).startOf('month')
                const monthEnd = dayjs(selectedDate).endOf('month')
                const firstWeekStart = monthStart.startOf('isoWeek')
                const weeks = []
                let current = firstWeekStart
                while (current.isBefore(monthEnd) || current.isSame(monthEnd, 'day')) {
                  weeks.push(current)
                  current = current.add(1, 'week')
                }
                return weeks.map((weekStart, index) => {
                  const weekNumber = String(index + 1)
                  const plan = weekPlans[weekNumber]
                  return (
                    <div key={weekNumber} className="flex items-center justify-center h-8 sm:h-11">
                      <div className="flex gap-0.5">
                        <button
                          onClick={() => handleCommutePlan(weekNumber, '8시')}
                          className={`text-[12px] w-6 py-1.5 rounded-lg border transition ${
                            plan === '8시'
                              ? 'bg-blue-500 text-white border-blue-500'
                              : 'bg-white dark:bg-zinc-700 text-gray-400 dark:text-zinc-300 border-gray-300 dark:border-zinc-500'
                          }`}
                        >
                          8시
                        </button>
                        <button
                          onClick={() => handleCommutePlan(weekNumber, '9시')}
                          className={`text-[12px] w-6 py-1.5 rounded-lg border transition ${
                            plan === '9시'
                              ? 'bg-green-500 text-white border-green-500'
                              : 'bg-white dark:bg-zinc-700 text-gray-400 dark:text-zinc-300 border-gray-300 dark:border-zinc-500'
                          }`}
                        >
                          9시
                        </button>
                      </div>
                    </div>
                  )
                })
              })()}
            </div>
          </div>
        </div>
        {/* 근무시간 입력 */}
        <div className="bg-white dark:bg-zinc-800 rounded-lg border border-gray-200 dark:border-zinc-700 p-4 mb-4">
          <div className="flex justify-between items-center mb-3">
            <h2 className="font-semibold dark:text-white">
              {dayjs(selectedDate).format('YYYY년 MM월 DD일')} 근무 입력
            </h2>
            {isLocked && !isAnnualVacation && (
              <div className="flex gap-2">
                <button
                  onClick={() => setIsLocked(false)}
                  className="flex items-center gap-1 text-xs bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300 px-3 py-1 rounded-lg hover:bg-gray-200 dark:hover:bg-zinc-600"
                >
                  <Pencil size={12} strokeWidth={2} /> 수정
                </button>
                <button
                  onClick={() => setConfirmingDelete(true)}
                  disabled={deleteLoading}
                  className="flex items-center gap-1 text-xs bg-red-50 text-red-500 px-3 py-1 rounded-lg hover:bg-red-100"
                >
                  <Trash2 size={12} strokeWidth={2} /> 삭제
                </button>
              </div>
            )}
          </div>
          {isAnnualVacation && (
            <p className="text-xs text-orange-500 mb-3">
              연차인 날은 근무 입력을 할 수 없어요. 저장된 근무기록이 있었다면 자동으로 삭제됐어요.
            </p>
          )}
          <div className="flex gap-2 mb-2">
            <div className="flex gap-20 mb-2">
              <div className="flex-1">
                <label className="text-sm text-gray-500 dark:text-zinc-400">출근</label>
                <div className="flex gap-1 mt-1">
                  <select
                    value={startTime ? startTime.split(':')[0] : ''}
                    onChange={(e) =>
                      applyTimes({
                        start: `${e.target.value}:${startTime ? startTime.split(':')[1] : '00'}`,
                      })
                    }
                    disabled={workInputDisabled}
                    className={`flex-1 border rounded-lg px-2 py-2 dark:bg-zinc-700 dark:border-zinc-600 dark:text-zinc-200 ${workInputDisabled ? 'bg-gray-50 dark:bg-zinc-900 text-gray-400' : ''}`}
                  >
                    <option value="">시</option>
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={String(i).padStart(2, '0')}>
                        {String(i).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                  <span className="flex items-center text-gray-400">:</span>
                  <select
                    value={startTime ? startTime.split(':')[1] : ''}
                    onChange={(e) =>
                      applyTimes({
                        start: `${startTime ? startTime.split(':')[0] : '00'}:${e.target.value}`,
                      })
                    }
                    disabled={workInputDisabled}
                    className={`flex-1 border rounded-lg px-2 py-2  dark:bg-zinc-700 dark:border-zinc-600 dark:text-zinc-200 ${workInputDisabled ? 'bg-gray-50 dark:bg-zinc-900 text-gray-400' : ''}`}
                  >
                    <option value="">분</option>
                    <option value="00">00</option>
                    <option value="15">15</option>
                    <option value="30">30</option>
                    <option value="45">45</option>
                  </select>
                </div>
              </div>

              <div className="flex-1">
                <label className="text-sm text-gray-500 dark:text-zinc-400">퇴근</label>
                <div className="flex gap-1 mt-1 items-center">
                  <select
                    value={endTime ? endTime.split(':')[0] : ''}
                    onChange={(e) =>
                      applyTimes({
                        end: `${e.target.value}:${endTime ? endTime.split(':')[1] : '00'}`,
                      })
                    }
                    disabled={workInputDisabled}
                    className={`flex-1 border rounded-lg px-2 py-2  dark:bg-zinc-700 dark:border-zinc-600 dark:text-zinc-200 ${workInputDisabled ? 'bg-gray-50 dark:bg-zinc-900 text-gray-400' : ''}`}
                  >
                    <option value="">시</option>
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={String(i).padStart(2, '0')}>
                        {String(i).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                  <span className="flex items-center text-gray-400">:</span>
                  <select
                    value={endTime ? endTime.split(':')[1] : ''}
                    onChange={(e) =>
                      applyTimes({
                        end: `${endTime ? endTime.split(':')[0] : '00'}:${e.target.value}`,
                      })
                    }
                    disabled={workInputDisabled}
                    className={`flex-1 border rounded-lg px-2 py-2  dark:bg-zinc-700 dark:border-zinc-600 dark:text-zinc-200 ${workInputDisabled ? 'bg-gray-50 dark:bg-zinc-900 text-gray-400' : ''}`}
                  >
                    <option value="">분</option>
                    <option value="00">00</option>
                    <option value="15">15</option>
                    <option value="30">30</option>
                    <option value="45">45</option>
                  </select>
                  {!workInputDisabled && (
                    <button
                      onClick={() => applyTimes({ nextDay: !isNextDay })}
                      className={`text-[12px] px-1.5 py-1 rounded-lg border transition shrink-0 ${
                        isNextDay
                          ? 'bg-blue-500 text-white border-blue-500'
                          : 'bg-white dark:bg-zinc-700 text-gray-400 dark:text-zinc-300 border-gray-300 dark:border-zinc-500'
                      }`}
                    >
                      익일
                    </button>
                  )}
                  {isLocked && isNextDay && (
                    <span className="text-[11px] text-blue-500 shrink-0">익일</span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <WorkMattersEditor
            entries={matters}
            onChange={setMatters}
            totalHours={calcCurrentTotalHours()}
            disabled={workInputDisabled}
          />
          <div className="mb-2">
            <label className="text-sm text-gray-500 dark:text-zinc-400">휴게시간 (분)</label>
            <input
              type="number"
              value={breakMinutes}
              onChange={(e) => applyTimes({ breakMin: e.target.value })}
              disabled={workInputDisabled}
              className={`w-full border rounded-lg px-3 py-2 mt-1 dark:bg-zinc-700 dark:border-zinc-600 dark:text-zinc-200 ${
                workInputDisabled ? 'bg-gray-50 dark:bg-zinc-900 text-gray-400' : ''
              }`}
            />
          </div>
          <div className="mb-3">
            <label className="text-sm text-gray-500 dark:text-zinc-400">메모</label>
            <input
              type="text"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              disabled={workInputDisabled}
              className={`w-full border rounded-lg px-3 py-2 mt-1 dark:bg-zinc-700 dark:border-zinc-600 dark:text-zinc-200 ${
                workInputDisabled ? 'bg-gray-50 dark:bg-zinc-900 text-gray-400' : ''
              }`}
            />
          </div>
          {!workInputDisabled && (
            <Button onClick={handleSave} disabled={loading} fullWidth>
              {loading ? '저장 중...' : '저장'}
            </Button>
          )}
        </div>
        {/* 휴가 입력 */}
        <div className="bg-white dark:bg-zinc-800 rounded-lg border border-gray-200 dark:border-zinc-700 p-4 mb-4">
          <h2 className="font-semibold mb-3 dark:text-white">
            {dayjs(selectedDate).format('YYYY년 MM월 DD일')} 휴가
          </h2>
          <div className="flex gap-2">
            {[
              { type: 'annual', label: '연차' },
              { type: 'morning', label: '오전반차' },
              { type: 'afternoon', label: '오후반차' },
              { type: 'special', label: '특휴/대휴' },
            ].map(({ type, label }) => (
              <button
                key={type}
                onClick={() => handleVacation(type)}
                disabled={vacationLoading}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition flex items-center justify-center gap-1 ${
                  vacation === type
                    ? 'bg-orange-500 text-white dark:bg-orange-700 dark:text-orange-50'
                    : 'bg-orange-50 text-orange-500 hover:bg-orange-100 dark:bg-orange-950/50 dark:text-orange-300 dark:hover:bg-orange-950/80'
                }`}
              >
                {vacation === type && <Check size={14} strokeWidth={2.5} />}
                {label}
              </button>
            ))}
          </div>
          {vacation && (
            <p className="text-xs text-center text-gray-500 dark:text-zinc-400 mt-2">
              다시 누르면 취소돼요
            </p>
          )}
        </div>

        {/* 원격근무 */}
        <div className="bg-white dark:bg-zinc-800 rounded-lg border border-gray-200 dark:border-zinc-700 p-4 mb-4">
          <h2 className="font-semibold mb-3 dark:text-white">
            {dayjs(selectedDate).format('YYYY년 MM월 DD일')} 원격근무
          </h2>
          <button
            onClick={handleRemote}
            disabled={remoteLoading || isAnnualVacation}
            className={`w-full py-2 rounded-lg text-sm font-medium transition flex items-center justify-center gap-1 ${
              isRemote
                ? 'bg-indigo-500 text-white dark:bg-indigo-700 dark:text-indigo-50'
                : isAnnualVacation
                  ? 'bg-gray-100 text-gray-400 dark:bg-zinc-700 dark:text-zinc-500 cursor-not-allowed'
                  : 'bg-indigo-50 text-indigo-500 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950/80'
            }`}
          >
            {isRemote && <Check size={14} strokeWidth={2.5} />}
            원격근무
          </button>
          {isRemote && (
            <p className="text-xs text-center text-gray-500 dark:text-zinc-400 mt-2">
              다시 누르면 취소돼요
            </p>
          )}
        </div>

        {/* 출장 정산 바로가기 — 입력은 출장 정산 페이지에서 한다 (출근하지 않은 날도 입력 가능) */}
        <Link
          href={`/settlement?date=${dayjs(selectedDate).format('YYYY-MM-DD')}`}
          className="flex items-center justify-between bg-white dark:bg-zinc-800 rounded-lg border border-gray-200 dark:border-zinc-700 p-4 mb-4 hover:bg-gray-50 dark:hover:bg-zinc-700/60 transition"
        >
          <span className="text-sm font-medium dark:text-white">
            {dayjs(selectedDate).format('MM월 DD일')} 출장 정산 입력
          </span>
          <ChevronRight size={16} className="text-gray-400" />
        </Link>

        {/* 주간 합산 */}
        <div className="bg-white dark:bg-zinc-800 rounded-lg border border-gray-200 dark:border-zinc-700 p-4 mb-8">
          <div className="flex items-center gap-2 mb-3">
            <h2 className="font-semibold flex-1 dark:text-white">주간 근무시간</h2>
            <button
              onClick={() => setViewedWeek(dayjs(viewedWeek).subtract(1, 'week').toDate())}
              className="px-3 py-1 bg-gray-100 dark:bg-zinc-700 dark:text-zinc-300 rounded-lg hover:bg-gray-200 dark:hover:bg-zinc-600 text-sm"
            >
              ◀
            </button>
            <span className="text-sm font-semibold text-gray-700 dark:text-zinc-300">
              {dayjs(viewedWeek).startOf('isoWeek').format('MM/DD')} ~{' '}
              {dayjs(viewedWeek).endOf('isoWeek').format('MM/DD')}
            </span>
            <button
              onClick={() => setViewedWeek(dayjs(viewedWeek).add(1, 'week').toDate())}
              className="px-3 py-1 bg-gray-100 dark:bg-zinc-700 dark:text-zinc-300 rounded-lg hover:bg-gray-200 dark:hover:bg-zinc-600 text-sm"
            >
              ▶
            </button>
          </div>
          <div className="flex gap-2 mb-3">
            <StatCard label="전체" value={`${totalWeeklyHours.toFixed(2)}시간`} tone="gray" />
            <StatCard label="평일" value={`${weekdayHours.toFixed(2)}시간`} tone="blue" />
            <StatCard label="휴일" value={`${weekendHours.toFixed(2)}시간`} tone="orange" />
          </div>
          {weeklyLogs.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-zinc-400">이 주 기록이 없어요.</p>
          ) : (
            weeklyLogs.map((log) => (
              <div
                key={log.id}
                className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm py-2 border-b dark:border-zinc-700 dark:text-zinc-300"
              >
                <span>{dayjs(log.date).format('MM/DD (ddd)')}</span>
                {/* 가운데 출퇴근 시간은 고정폭 + 가운데 정렬이라 근무시간 글자 수와 무관하게 위치가 같다. */}
                <span className="w-[8.5rem] text-center tabular-nums">
                  {log.start_time} ~ {log.end_time}
                </span>
                <span className="font-semibold text-right">{calcHours(log)}시간</span>
              </div>
            ))
          )}
        </div>

        {toast && (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className="fixed bottom-24 md:bottom-8 left-1/2 md:left-[calc(50%+8rem)] -translate-x-1/2 z-[100] flex items-center gap-2.5 max-w-[calc(100vw-2rem)] md:max-w-[calc(100vw-18rem)] bg-gray-700 dark:bg-zinc-600 shadow-lg rounded-full pl-2 pr-4 py-2"
          >
            <span
              className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-white ${
                toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
              }`}
            >
              {toast.type === 'success' ? (
                <Check size={14} strokeWidth={3} />
              ) : (
                <X size={14} strokeWidth={3} />
              )}
            </span>
            <span className="text-sm text-white">{toast.text}</span>
          </div>
        )}

        <ConfirmDialog
          open={confirmingDelete}
          tone="danger"
          busy={deleteLoading}
          title="이 날의 근무기록을 삭제할까요?"
          description={`${dayjs(selectedDate).format('YYYY년 MM월 DD일')}의 근무 시간과 안건별 공수가 함께 삭제돼요.`}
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
