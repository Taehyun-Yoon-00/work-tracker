'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import dayjs from 'dayjs'
// isoWeek 플러그인은 lib/dates가 한 번만 등록한다. side-effect import로 이 파일에서도 적용된다.
import '../lib/dates'
import { supabase } from '../lib/supabase'
import { getWeeksOfMonth, getSettlementPeriod } from '../lib/dates'
import { fetchSubstituteHolidays } from '../lib/holidays'
import {
  getDashboardUnits,
  buildStatRows,
  groupLogsByUser,
  DETAIL_UNIT_NOUN,
  WEEKLY_UNIT_NOUN,
  UNIT_NAME_HEADER,
  type ScopeLevel,
  type DashboardUnitLevel,
  type DashboardUnit,
  type DashboardMemberRow,
} from '../lib/dashboardStats'
import OrgScopeSelect, { OrgScopeOption } from '../components/ui/OrgScopeSelect'
import LoadError from '../components/ui/LoadError'
import SkeletonRows from '../components/ui/SkeletonRows'
import { ICON_BUTTON_CLASS } from '../components/ui/Button'
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react'
import SectionHeader from '../components/ui/SectionHeader'
import SegmentedControl from '../components/ui/SegmentedControl'
import UnitStatBarRow from '../components/ui/UnitStatBarRow'
import { FIELD_SKIN } from '../components/ui/field'
import { PANEL_CLASS } from '../components/ui/Card'

// 대시보드 조회 범위 (req 6).
// - team: 팀장(team_members.role='admin') 기본 범위. 팀 하나.
// - department: 부장 기본 범위. 이 부서(부서 직속 + 산하 모든 팀).
// - division: 부문장 기본 범위. 이 부문(산하 모든 부서).
// - company: 총괄 관리자/마스터 기본 범위. 회사 전체.
//
// 역할별로 선택 가능한 옵션(조직 단위 콤보박스 하나에 모두 담긴다):
//   (위임)          → 조직 관리에서 "대시보드 조회"를 위임받은 부문/부서/팀은
//                     부문장/부장/팀장과 같은 범위로 아래에 합쳐진다 (030_dashboard_delegation)
//   팀장            → 본인이 팀장인 팀들
//   부장          → 부서 전체 + 그 산하 팀들
//   부문장          → 부문 전체 + 그 산하 부서들
//   총괄 관리자     → 회사 전체 + 산하 부문들
//   마스터(시스템)  → 회사 전체 + 전체 부문 · 부서 · 팀 트리
//
// ScopeLevel 자체(및 그 아래 상세 표시 단위 계산)는 lib/dashboardStats로 옮겼다 —
// "선택한 조직 전체 통계 + 한 단계 아래 조직 단위 비교"라는 원칙을 이 페이지와 무관하게
// 재사용할 수 있게 하기 위함이다(요구사항 6, 7).

// 월간 통계 집계 기준.
// - calendar: 달력상 1일 ~ 말일
// - settlement: 정산 기준(전월 16일 ~ 당월 15일). 팀 상세/리포트 페이지와 같은 규칙(lib/dates.ts).
// 주간 통계는 이 값과 무관하게 항상 월~일 단위로 고정된다.
type MonthPeriodMode = 'calendar' | 'settlement'

interface WeekRange {
  label: string
  start: string
  end: string
}

/** 주간 라벨: "1주"가 아닌 실제 날짜 범위("7/28~8/3")로 표시. 연도가 다르면 시작일에 연도를 붙인다. */
function formatWeekLabel(start: dayjs.Dayjs, end: dayjs.Dayjs): string {
  const startLabel = start.year() === end.year() ? start.format('M/D') : start.format('YY.M/D')
  return `${startLabel}~${end.format('M/D')}`
}

/**
 * 해당 달이 걸쳐 있는 주(월요일~일요일) 목록.
 * 월의 시작/끝 주가 이전 달·다음 달과 겹치는 경우 그 주 전체(양쪽 달의 날짜 포함)를 그대로 담는다 —
 * 예) 7월 마지막 주가 8월 1~3일까지 걸쳐 있으면 그 주의 범위는 7/28~8/3이 된다.
 * 이 범위를 기준으로 로그를 조회하면 7월/8월 어느 쪽에서 보더라도 같은 주는 같은 합계로 보인다.
 */
function getMonthWeekRanges(monthDate: dayjs.Dayjs): WeekRange[] {
  return getWeeksOfMonth(monthDate).map((weekStart) => {
    const weekEnd = weekStart.endOf('isoWeek')
    return {
      label: formatWeekLabel(weekStart, weekEnd),
      start: weekStart.format('YYYY-MM-DD'),
      end: weekEnd.format('YYYY-MM-DD'),
    }
  })
}

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [checking, setChecking] = useState(true)

  // 조직 단위 선택 — 레벨(팀/부서/부문/전체)과 항목을 나눈 2단계 선택 대신,
  // 역할에 맞게 미리 평탄화한 옵션 목록에서 한 번만 고르는 단일 콤보박스를 쓴다.
  const [scopeOptions, setScopeOptions] = useState<OrgScopeOption[]>([])
  const [selectedScope, setSelectedScope] = useState<OrgScopeOption | null>(null)

  const today = useMemo(() => dayjs(), [])
  const [targetYear, setTargetYear] = useState(today.year())
  const [targetMonth, setTargetMonth] = useState(today.month() + 1)
  const [periodMode, setPeriodMode] = useState<MonthPeriodMode>('calendar')

  // 상세 표시 단위(개인/팀/부서/부문)와 그 목록, 그리고 선택한 조직 전체 구성원.
  // scope가 바뀌면 fetchStats에서 세 값을 함께 갱신한다(lib/dashboardStats.getDashboardUnits).
  const [unitLevel, setUnitLevel] = useState<DashboardUnitLevel>('member')
  const [units, setUnits] = useState<DashboardUnit[]>([])
  const [allMembers, setAllMembers] = useState<DashboardMemberRow[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [substituteHolidays, setSubstituteHolidays] = useState<string[]>([])
  const [loadingStats, setLoadingStats] = useState(false)
  const [statsError, setStatsError] = useState(false)
  const statsSeqRef = useRef(0)

  useEffect(() => {
    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      setUser(user)

      const [
        { data: profileData },
        { data: generalAdminRow },
        { data: headDivs },
        { data: headDepts },
        { data: adminTeamRows },
        { data: delegatedDivRows },
        { data: delegatedDeptRows },
        { data: delegatedTeamRows },
        substituteHolidayDates,
      ] = await Promise.all([
        supabase.from('profiles').select('is_master').eq('id', user.id).single(),
        supabase.from('general_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
        supabase.from('divisions').select('id, name').eq('head_user_id', user.id),
        supabase
          .from('departments')
          .select('id, name, division_id, divisions(name)')
          .eq('head_user_id', user.id),
        supabase
          .from('team_members')
          .select('team_id, teams(id, name, department_id, departments(name, division_id, divisions(name)))')
          .eq('user_id', user.id)
          .eq('role', 'admin'),
        // 대시보드 조회 권한을 위임받은 조직 단위 (조직 관리 > 권한 위임)
        supabase
          .from('division_approvers')
          .select('division_id, divisions(id, name)')
          .eq('user_id', user.id)
          .eq('can_dashboard', true),
        supabase
          .from('department_approvers')
          .select('department_id, departments(id, name, division_id, divisions(name))')
          .eq('user_id', user.id)
          .eq('can_dashboard', true),
        supabase
          .from('team_approvers')
          .select(
            'team_id, teams(id, name, department_id, departments(name, division_id, divisions(name)))'
          )
          .eq('user_id', user.id)
          .eq('can_dashboard', true),
        fetchSubstituteHolidays(),
      ])
      setSubstituteHolidays(substituteHolidayDates)
      const isMasterFlag = !!profileData?.is_master
      const isGeneralAdmin = !!generalAdminRow

      // 직책(부문장/부장/팀장)으로 갖는 조회 범위 + 위임받은 조회 범위를 한 목록으로 합친다.
      // 위임은 직책과 같은 범위를 갖는다: 부문 위임 = 부문장, 부서 위임 = 부장, 팀 위임 = 해당 팀.
      // 같은 조직이 중복되어도 아래 addOpt가 걸러준다.
      const viewDivs: any[] = [
        ...(headDivs || []),
        ...(delegatedDivRows || []).map((r: any) => r.divisions).filter(Boolean),
      ]
      const viewDepts: any[] = [
        ...(headDepts || []),
        ...(delegatedDeptRows || []).map((r: any) => r.departments).filter(Boolean),
      ]
      const viewTeamRows: any[] = [
        ...(adminTeamRows || []),
        ...(delegatedTeamRows || []).filter((r: any) => r.teams),
      ]

      // 조직 단위 콤보박스 옵션 — 역할에 따라 접근 가능한 범위를, 상위 조직부터 이어붙인
      // 경로 형태의 라벨("기술부문", "기술부문 > 제어기술부")로 평탄화한다. 경로 자체가
      // "그 조직 전체"를 의미하므로 별도의 "전체" 표시는 회사 최상위 옵션에만 붙인다.
      //
      // 한 사람이 여러 조직장을 겸임할 수 있으므로(예: 부문장이면서 동시에 다른 부서의
      // 부장), 역할별 옵션을 배타적으로 고르지 않고 해당되는 역할을 모두 합쳐서 보여준다.
      // 마스터는 이미 전체 트리를 보므로 예외적으로 다른 역할과 합치지 않는다.
      const opts: OrgScopeOption[] = []
      const seen = new Set<string>()
      const addOpt = (opt: OrgScopeOption) => {
        const key = `${opt.level}:${opt.entityId}`
        if (seen.has(key)) return
        seen.add(key)
        opts.push(opt)
      }

      if (isMasterFlag) {
        // 마스터: 회사 전체 + 전체 부문 · 부서 · 팀 트리
        const [{ data: allDivs }, { data: allDepts }, { data: allTeams }] = await Promise.all([
          supabase.from('divisions').select('id, name').order('display_order', { ascending: true }),
          supabase
            .from('departments')
            .select('id, name, division_id')
            .order('division_id', { ascending: true })
            .order('display_order', { ascending: true }),
          supabase
            .from('teams')
            .select('id, name, department_id')
            .order('department_id', { ascending: true })
            .order('display_order', { ascending: true }),
        ])
        const deptsByDivision = new Map<string, any[]>()
        ;(allDepts || []).forEach((d: any) => {
          const arr = deptsByDivision.get(d.division_id) || []
          arr.push(d)
          deptsByDivision.set(d.division_id, arr)
        })
        const teamsByDepartment = new Map<string, any[]>()
        ;(allTeams || []).forEach((t: any) => {
          const arr = teamsByDepartment.get(t.department_id) || []
          arr.push(t)
          teamsByDepartment.set(t.department_id, arr)
        })

        addOpt({ level: 'company', entityId: '', label: '전체' })
        ;(allDivs || []).forEach((div: any) => {
          addOpt({ level: 'division', entityId: div.id, label: div.name })
          ;(deptsByDivision.get(div.id) || []).forEach((dept: any) => {
            const deptLabel = `${div.name} > ${dept.name}`
            addOpt({ level: 'department', entityId: dept.id, label: deptLabel })
            ;(teamsByDepartment.get(dept.id) || []).forEach((team: any) => {
              addOpt({
                level: 'team',
                entityId: team.id,
                label: `${deptLabel} > ${team.name}`,
              })
            })
          })
        })
      } else {
        // 마스터가 아니면 겸임 중인 역할을 모두 합친다.
        if (isGeneralAdmin) {
          // 총괄 관리자: 회사 전체 + 산하 부문들
          const { data: allDivs } = await supabase
            .from('divisions')
            .select('id, name')
            .order('display_order', { ascending: true })
          addOpt({ level: 'company', entityId: '', label: '전체' })
          ;(allDivs || []).forEach((div: any) => {
            addOpt({ level: 'division', entityId: div.id, label: div.name })
          })
        }

        if (viewDivs.length > 0) {
          // 부문장: 부문 전체 + 그 산하 부서들
          // 부문별 부서 조회는 서로 독립적이라 동시에 실행한다. (옵션 추가 순서는 부문 순서 그대로)
          const headDivDeptResults = await Promise.all(
            viewDivs.map((div: any) =>
              supabase
                .from('departments')
                .select('id, name')
                .eq('division_id', div.id)
                .order('display_order', { ascending: true })
            )
          )
          viewDivs.forEach((div: any, i: number) => {
            addOpt({ level: 'division', entityId: div.id, label: div.name })
            ;(headDivDeptResults[i].data || []).forEach((dept: any) => {
              addOpt({
                level: 'department',
                entityId: dept.id,
                label: `${div.name} > ${dept.name}`,
              })
            })
          })
        }

        if (viewDepts.length > 0) {
          // 부장: 부서 전체 + 그 산하 팀들
          for (const dept of viewDepts) {
            const divName = (dept as any).divisions?.name
            const deptLabel = divName ? `${divName} > ${dept.name}` : dept.name
            addOpt({ level: 'department', entityId: dept.id, label: deptLabel })
            const { data: teams } = await supabase
              .from('teams')
              .select('id, name')
              .eq('department_id', dept.id)
              .order('display_order', { ascending: true })
            ;(teams || []).forEach((team: any) => {
              addOpt({
                level: 'team',
                entityId: team.id,
                label: `${deptLabel} > ${team.name}`,
              })
            })
          }
        }

        // 팀장 + 팀 단위 위임: 본인이 팀장이거나 대시보드 조회를 위임받은 팀들 (다른 역할과 함께 겸임 중이어도 항상 포함)
        viewTeamRows
          .map((row: any) => row.teams)
          .filter(Boolean)
          .forEach((team: any) => {
            const dept = team.departments
            const divName = dept?.divisions?.name
            const label = [divName, dept?.name, team.name].filter(Boolean).join(' > ')
            addOpt({ level: 'team', entityId: team.id, label })
          })
      }

      if (opts.length === 0) {
        // 대시보드를 조회할 권한(팀장 이상 또는 조회 위임)이 없으면 접근 차단
        router.replace('/')
        return
      }

      setScopeOptions(opts)
      setSelectedScope(opts[0])
      setChecking(false)
    }
    init()
  }, [])

  // 월간 통계 기간: 토글에 따라 "달력 1일~말일" 또는 "정산 기준 전월16일~당월15일"을 쓴다.
  // 선택한 연/월을 "당월"로 보고, 정산 기준은 report/team 상세 페이지와 같은 규칙(lib/dates.ts)을 따른다.
  const { periodStart, periodEnd } = useMemo(() => {
    const monthStart = dayjs(`${targetYear}-${String(targetMonth).padStart(2, '0')}-01`)
    if (periodMode === 'settlement') {
      const { start, end } = getSettlementPeriod(monthStart)
      return { periodStart: start, periodEnd: end }
    }
    return {
      periodStart: monthStart.startOf('month').format('YYYY-MM-DD'),
      periodEnd: monthStart.endOf('month').format('YYYY-MM-DD'),
    }
  }, [targetYear, targetMonth, periodMode])

  // 주간 통계는 통계 기준 토글과 무관하게 항상 달력상 해당 월에 걸친 주(월~일) 기준이다.
  const weeks = useMemo(
    () => getMonthWeekRanges(dayjs(`${targetYear}-${String(targetMonth).padStart(2, '0')}-01`)),
    [targetYear, targetMonth]
  )

  // 실제 로그 조회 범위: "이번 달에 걸친 주(월~일) 전체 범위"와 "월간 통계 기간(달력 또는 정산 기준)"을
  // 모두 포함하도록 넓게 잡는다. 정산 기준(16~15일)은 주 범위보다 이전 달까지 더 거슬러 올라갈 수 있어서
  // 둘 중 더 이른 시작일 / 더 늦은 종료일을 사용해야 두 통계 모두 정확하게 계산된다.
  const { fetchRangeStart, fetchRangeEnd } = useMemo(() => {
    if (weeks.length === 0) return { fetchRangeStart: periodStart, fetchRangeEnd: periodEnd }
    const weekRangeStart = weeks[0].start
    const weekRangeEnd = weeks[weeks.length - 1].end
    return {
      fetchRangeStart: weekRangeStart < periodStart ? weekRangeStart : periodStart,
      fetchRangeEnd: weekRangeEnd > periodEnd ? weekRangeEnd : periodEnd,
    }
  }, [weeks, periodStart, periodEnd])

  // ---- scope에 따른 상세 표시 단위 + 전체 구성원 조회 ----
  // 조직 조회 자체(정렬 규칙, 직속 인원 처리 등)는 lib/dashboardStats.getDashboardUnits로
  // 옮겼다. 이 페이지는 그 결과(units, allMembers)를 가지고 화면을 그리는 데만 집중한다.
  const fetchStats = async (level: ScopeLevel, entityId: string, start: string, end: string) => {
    // 조직·월을 빨리 바꿀 때 늦게 온 이전 응답이 새 선택을 덮지 않게 마지막 요청만 반영한다
    const seq = ++statsSeqRef.current
    setLoadingStats(true)
    try {
      await fetchStatsInner(seq, level, entityId, start, end)
    } catch (e) {
      if (seq !== statsSeqRef.current) return
      console.error('대시보드 조회 실패', e)
      setStatsError(true)
      setLoadingStats(false)
    }
  }

  const fetchStatsInner = async (seq: number, level: ScopeLevel, entityId: string, start: string, end: string) => {
    const result = await getDashboardUnits(level, entityId)
    if (seq !== statsSeqRef.current) return
    setUnitLevel(result.unitLevel)
    setUnits(result.units)
    setAllMembers(result.allMembers)

    if (result.allMembers.length === 0) {
      setLogs([])
      setStatsError(false)
      setLoadingStats(false)
      return
    }

    // 월간 통계 기간뿐 아니라, 그 달에 걸친 주(週) 전체 범위까지 포함해서 조회한다.
    const { data: logData, error: logError } = await supabase
      .from('work_logs')
      .select('user_id, date, start_time, end_time, break_minutes, is_next_day')
      .in(
        'user_id',
        result.allMembers.map((m) => m.userId)
      )
      .gte('date', start)
      .lte('date', end)

    if (seq !== statsSeqRef.current) return
    // 조회 실패를 "0h"로 보이지 않게 따로 표시한다
    if (logError) {
      console.error('근무기록 조회 실패', logError)
      setStatsError(true)
      setLoadingStats(false)
      return
    }
    setStatsError(false)
    setLogs(logData || [])
    setLoadingStats(false)
  }

  const retryStats = () => {
    if (!selectedScope) return
    fetchStats(selectedScope.level as ScopeLevel, selectedScope.entityId, fetchRangeStart, fetchRangeEnd)
  }

  useEffect(() => {
    if (checking || !selectedScope) return
    fetchStats(
      selectedScope.level as ScopeLevel,
      selectedScope.entityId,
      fetchRangeStart,
      fetchRangeEnd
    )
  }, [checking, selectedScope, fetchRangeStart, fetchRangeEnd])

  // 월간 통계는 달력상 이번 달(periodStart~periodEnd)에 해당하는 로그만 사용한다.
  const monthlyLogs = useMemo(
    () => logs.filter((log) => log.date >= periodStart && log.date <= periodEnd),
    [logs, periodStart, periodEnd]
  )
  const monthlyLogsByUser = useMemo(() => groupLogsByUser(monthlyLogs), [monthlyLogs])
  const logsByUser = useMemo(() => groupLogsByUser(logs), [logs])

  // 조직 전체 통계(요구사항 7의 "선택한 조직 전체") — allMembers 전체를 unit 하나로 묶어
  // buildStatRows에 넘기면 상세 단위와 완전히 같은 계산 로직으로 총합을 얻을 수 있다.
  const totalUnit = useMemo<DashboardUnit[]>(
    () => [{ id: '__total__', name: '전체', members: allMembers }],
    [allMembers]
  )
  const totalStats = useMemo(
    () => buildStatRows(totalUnit, monthlyLogsByUser, [], substituteHolidays)[0],
    [totalUnit, monthlyLogsByUser, substituteHolidays]
  )

  // 상세 통계: 선택한 scope 한 단계 아래 조직 단위(개인/팀/부서/부문)별 월간 합계.
  // units는 조직관리 순서(display_order 기준)를 그대로 따르므로 여기서 다시 정렬하지 않는다.
  const detailStatRows = useMemo(
    () => buildStatRows(units, monthlyLogsByUser, [], substituteHolidays),
    [units, monthlyLogsByUser, substituteHolidays]
  )
  const maxHours = Math.max(1, ...detailStatRows.map((r) => r.totalHours))

  // 부서 직속 행 펼치기 — 팀 단위 목록에서 "부서 직속"만 개인별로 펼쳐볼 수 있다.
  // (팀 소속 개인은 팀 대시보드에서 확인 가능하지만, 직속 인원은 볼 방법이 없었기 때문)
  // 직속 unit의 id는 lib/dashboardStats에서 `${부서id}-direct`로 만든다.
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // 직속 unit → 소속 인원별 월간 통계. 개인 한 명을 unit 하나로 보고 같은 buildStatRows를 재사용한다.
  const directMemberRowsByUnit = useMemo(() => {
    const map = new Map<string, ReturnType<typeof buildStatRows>>()
    if (unitLevel !== 'team') return map
    units
      .filter((u) => u.id.endsWith('-direct'))
      .forEach((u) => {
        const memberUnits: DashboardUnit[] = u.members.map((m) => ({
          id: m.userId,
          name: m.name,
          members: [m],
        }))
        map.set(u.id, buildStatRows(memberUnits, monthlyLogsByUser, [], substituteHolidays))
      })
    return map
  }, [units, unitLevel, monthlyLogsByUser, substituteHolidays])

  // 주간 통계: 이번 달에 걸친 각 주(월~일) 전체 범위 기준, 상세 통계와 같은 단위(unit)로 집계한다.
  // 월 경계를 넘나드는 주도 그 주에 속한 모든 날짜의 로그를 합산하므로, 어느 달에서 보든 같은 합계로 나온다.
  const weeklyStatRows = useMemo(
    () => buildStatRows(units, logsByUser, weeks, substituteHolidays),
    [units, logsByUser, weeks, substituteHolidays]
  )

  // 주간 통계의 부서 직속 행 펼치기 — 월간 상세 통계와 펼침 상태는 따로 관리한다.
  const [weeklyExpandedIds, setWeeklyExpandedIds] = useState<Set<string>>(new Set())
  const toggleWeeklyExpand = (id: string) =>
    setWeeklyExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // 직속 unit → 소속 인원별 주차별 통계 (월간과 같은 방식으로 개인 한 명을 unit 하나로 계산).
  const directWeeklyMemberRowsByUnit = useMemo(() => {
    const map = new Map<string, ReturnType<typeof buildStatRows>>()
    if (unitLevel !== 'team') return map
    units
      .filter((u) => u.id.endsWith('-direct'))
      .forEach((u) => {
        const memberUnits: DashboardUnit[] = u.members.map((m) => ({
          id: m.userId,
          name: m.name,
          members: [m],
        }))
        map.set(u.id, buildStatRows(memberUnits, logsByUser, weeks, substituteHolidays))
      })
    return map
  }, [units, unitLevel, logsByUser, weeks, substituteHolidays])

  const moveMonth = (diff: number) => {
    const next = dayjs(`${targetYear}-${String(targetMonth).padStart(2, '0')}-01`).add(
      diff,
      'month'
    )
    setTargetYear(next.year())
    setTargetMonth(next.month() + 1)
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

  if (checking) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mb-3 sm:mb-6 dark:text-white">대시보드</h1>
          <div className={`${PANEL_CLASS} p-4`}>
            <SkeletonRows rows={5} label="대시보드" />
          </div>
        </div>
      </div>
    )
  }

  // 시간 표시는 한 형식으로 맞춘다(총합만 천 단위 쉼표가 붙어 1,234h와 1234h가 섞였다)
  const fmtH = (h: number) => `${h.toLocaleString('ko-KR')}h`
  const isCurrentMonth = targetYear === today.year() && targetMonth === today.month() + 1

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-3 sm:mb-6">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight dark:text-white">대시보드</h1>
        </div>

        {/* 조직 단위 필터 — 통계 기간과 독립된, 가장 상단의 별도 섹션 */}
        <div className={`${PANEL_CLASS} p-4 mb-4`}>
          <OrgScopeSelect
            options={scopeOptions}
            value={selectedScope}
            onChange={(opt) => setSelectedScope(opt)}
          />
        </div>

        {/* ===================== 월간 통계 ===================== */}
        <SectionHeader size="base" className="mb-2 px-1">
          월간 통계
        </SectionHeader>

        {/* 통계 기간 (연/월 선택 + 집계 기준 토글, 한 행에 배치) */}
        <div className={`${PANEL_CLASS} p-4 mb-4`}>
          {/* 좁은 화면에서는 한 줄에 다 들어가지 않아 화면 밖으로 밀리므로, 토글을 다음 줄 오른쪽으로 내린다 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button onClick={() => moveMonth(-1)} aria-label="이전 달" className={ICON_BUTTON_CLASS}>
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <select
                aria-label="연도"
                value={targetYear}
                onChange={(e) => setTargetYear(Number(e.target.value))}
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
                onChange={(e) => setTargetMonth(Number(e.target.value))}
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
              {/* 다른 달을 볼 때만 이번 달로 돌아오는 버튼을 보인다 */}
              {!isCurrentMonth && (
                <button
                  onClick={() => {
                    setTargetYear(today.year())
                    setTargetMonth(today.month() + 1)
                  }}
                  className="inline-flex h-7 items-center rounded-md px-2 text-xs font-semibold text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800"
                >
                  이번 달
                </button>
              )}
            </div>

            <SegmentedControl
              className="shrink-0 ml-auto"
              value={periodMode}
              onChange={setPeriodMode}
              options={[
                { value: 'calendar' as const, label: '달력 기준' },
                { value: 'settlement' as const, label: '정산 기준' },
              ]}
            />
          </div>
          <p className="text-right text-xs text-gray-600 dark:text-zinc-400 mt-1 pr-2">
            {periodMode === 'calendar' ? '1일~말일' : '전월 16일~당월 15일'} ·{' '}
            {dayjs(periodStart).format('YYYY.M.D')} ~ {dayjs(periodEnd).format('YYYY.M.D')}
          </p>
        </div>

        {/* 전체 요약 — 선택한 조직 "전체" 기준 총합을 하나의 통계 영역으로 묶어서 보여준다
           (요구사항 2~5, 7: 상세 단위와는 분리된 값). 항목마다 독립된 카드로 나누지 않고
           총 근무시간을 중심 지표로, 인원/평일/휴일을 보조 지표 행으로 배치한다. */}
        {/* 요약도 아래 상세와 같은 로딩·실패 상태를 따른다(바뀌는 동안 이전 범위 숫자가 남아 아래와 어긋났다) */}
        {statsError ? (
          <LoadError className="mb-4" message="근무 통계를 불러오지 못했어요." onRetry={retryStats} />
        ) : loadingStats ? (
          <div className={`${PANEL_CLASS} p-4 mb-4`}>
            <SkeletonRows rows={3} label="근무 통계" />
          </div>
        ) : (
        <div className={`${PANEL_CLASS} p-4 mb-4`}>
          <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">총 근무시간</p>
          <p className="text-2xl font-semibold dark:text-white mb-4">
            {fmtH(totalStats?.totalHours ?? 0)}
          </p>
          <div className="grid grid-cols-3 divide-x divide-gray-100 dark:divide-zinc-700 border-t border-gray-100 dark:border-zinc-700 pt-3">
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">인원</p>
              <p className="text-sm font-semibold dark:text-white">
                {(totalStats?.memberCount ?? 0)}명
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">평일 근무</p>
              <p className="text-sm font-semibold text-brand-700 dark:text-brand-400">
                {fmtH(totalStats?.weekdayHours ?? 0)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">휴일 근무</p>
              <p className="text-sm font-semibold text-orange-700 dark:text-orange-300">
                {fmtH(totalStats?.holidayHours ?? 0)}
              </p>
            </div>
          </div>
          {/* 0h가 "기록 없음"인지 알 수 있게 알려 준다 */}
          {(totalStats?.totalHours ?? 0) === 0 && (
            <p className="mt-3 text-sm text-gray-600 dark:text-zinc-400">이 기간에 기록된 근무가 아직 없어요.</p>
          )}
          {/* 평균·휴일이 무엇을 뜻하는지 짧게 밝힌다 */}
          <p className="mt-3 text-xs text-gray-500 dark:text-zinc-400 break-keep">
            평균은 총 근무시간 ÷ 인원(기록이 없는 인원 포함)이고, 휴일은 토·일·공휴일·대체공휴일이에요.
          </p>
        </div>
        )}

        {loadingStats || statsError ? null : (
          <>
            {/* 상세 통계 — scope에 따라 개인/팀/부서/부문 중 한 단계 아래 단위를 보여준다(요구사항 6, 11) */}
            <div className={`${PANEL_CLASS} p-4 mb-4`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold dark:text-white">
                  {DETAIL_UNIT_NOUN[unitLevel]}별 근무시간
                </h3>
                <span className="flex items-center gap-3 text-xs text-gray-500 dark:text-zinc-400">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-brand-500 inline-block" />
                    평일
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-orange-400 inline-block" />
                    휴일
                  </span>
                </span>
              </div>
              {detailStatRows.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-zinc-400 text-center py-4">
                  표시할 데이터가 없어요.
                </p>
              ) : (
                <div className="space-y-3 sm:space-y-2.5">
                  {detailStatRows.map((row) => {
                    // 그래프 계산 로직은 그대로 유지 — maxHours 대비 상대적인 막대 폭만 여기서 구하고,
                    // 실제 렌더링(라벨 폭, Desktop/Mobile 레이아웃)은 UnitStatBarRow가 담당한다.
                    const barPct =
                      row.totalHours > 0 ? Math.max(4, (row.totalHours / maxHours) * 100) : 0
                    const weekdayPct =
                      row.totalHours > 0 ? (row.weekdayHours / row.totalHours) * barPct : 0
                    const holidayPct =
                      row.totalHours > 0 ? (row.holidayHours / row.totalHours) * barPct : 0
                    // 부서 직속 행만 탭하면 소속 인원별 근무시간이 아래에 펼쳐진다.
                    const memberRows = directMemberRowsByUnit.get(row.id)
                    if (!memberRows || memberRows.length === 0) {
                      return (
                        <UnitStatBarRow
                          key={row.id}
                          unitLevel={unitLevel}
                          name={row.name}
                          totalHours={row.totalHours}
                          weekdayHours={row.weekdayHours}
                          holidayHours={row.holidayHours}
                          weekdayPct={weekdayPct}
                          holidayPct={holidayPct}
                          memberCount={row.memberCount}
                          averageHours={row.averageHours}
                        />
                      )
                    }
                    const expanded = expandedIds.has(row.id)
                    // 펼친 개인 막대는 직속 합계가 아니라 직속 인원 중 최댓값 기준으로 스케일한다.
                    const groupMax = Math.max(1, ...memberRows.map((r) => r.totalHours))
                    return (
                      <div key={row.id}>
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-label={`${row.name} 직속 인원별 근무시간 ${expanded ? '접기' : '펼치기'}`}
                          onClick={() => toggleExpand(row.id)}
                          className="block w-full text-left rounded-md hover:bg-gray-50 dark:hover:bg-zinc-700/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500"
                        >
                          <UnitStatBarRow
                            unitLevel={unitLevel}
                            name={`${expanded ? '▾' : '▸'} ${row.name}`}
                            totalHours={row.totalHours}
                            weekdayHours={row.weekdayHours}
                            holidayHours={row.holidayHours}
                            weekdayPct={weekdayPct}
                            holidayPct={holidayPct}
                            memberCount={row.memberCount}
                            averageHours={row.averageHours}
                          />
                        </button>
                        {expanded && (
                          <div className="mt-2 ml-3 pl-3 border-l-2 border-gray-100 dark:border-zinc-700 space-y-3 sm:space-y-2.5">
                            {memberRows.map((m) => {
                              const mBarPct =
                                m.totalHours > 0 ? Math.max(4, (m.totalHours / groupMax) * 100) : 0
                              const mWeekdayPct =
                                m.totalHours > 0 ? (m.weekdayHours / m.totalHours) * mBarPct : 0
                              const mHolidayPct =
                                m.totalHours > 0 ? (m.holidayHours / m.totalHours) * mBarPct : 0
                              return (
                                <UnitStatBarRow
                                  key={m.id}
                                  unitLevel="member"
                                  name={m.name}
                                  totalHours={m.totalHours}
                                  weekdayHours={m.weekdayHours}
                                  holidayHours={m.holidayHours}
                                  weekdayPct={mWeekdayPct}
                                  holidayPct={mHolidayPct}
                                  memberCount={1}
                                  averageHours={m.averageHours}
                                />
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* ===================== 주간 통계 ===================== */}
            <SectionHeader size="base" className="mb-2 px-1">
              주간 통계
            </SectionHeader>

            {/* 주차별 근무시간 — 1주(월~일) 단위. 월 경계에 걸친 주는 실제 날짜 범위로 표시하고,
               양쪽 달의 근무 기록을 합산해서 보여준다. */}
            <div className={`${PANEL_CLASS} p-4`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold dark:text-white">
                  {WEEKLY_UNIT_NOUN[unitLevel]}별 주차별 근무시간
                </h3>
                <span className="flex items-center gap-3 text-xs text-gray-500 dark:text-zinc-400">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-brand-500 inline-block" />
                    평일
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-orange-400 inline-block" />
                    휴일
                  </span>
                </span>
              </div>
              {weeklyStatRows.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-zinc-400 text-center py-4">
                  표시할 데이터가 없어요.
                </p>
              ) : (
                // 표만 가로로 스크롤하고(제목·범례는 그대로), 이름 열은 고정해 어떤 행인지 잃지 않게 한다
                <div className="overflow-x-auto -mx-4 px-4">
                <table className="w-full table-fixed text-sm min-w-[420px]">
                  {/* 이름 열은 고정폭, 나머지 주차 열은 남은 폭을 똑같이 나눠 가진다(등간격). */}
                  <colgroup>
                    <col className="w-[5.5rem] sm:w-28" />
                    {weeks.map((w) => (
                      <col key={w.start} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr className="border-b dark:border-zinc-700 text-gray-500 dark:text-zinc-400">
                      <th className="sticky left-0 z-10 bg-white py-2 text-left font-medium dark:bg-zinc-800">
                        {UNIT_NAME_HEADER[unitLevel]}
                      </th>
                      {weeks.map((w) => (
                        <th key={w.start} className="py-2 text-right font-medium whitespace-nowrap">
                          {/* 모바일에서는 "1/1\n~1/7"처럼 두 줄로 나눠 옆 주차와 붙어 보이지 않게 한다. */}
                          {w.label.split('~')[0]}
                          <br className="sm:hidden" />~{w.label.split('~')[1]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {weeklyStatRows.map((row) => {
                      // 부서 직속 행만 탭하면 소속 인원별 주차별 근무시간이 아래 행들로 펼쳐진다.
                      const memberRows = directWeeklyMemberRowsByUnit.get(row.id)
                      const expandable = !!memberRows && memberRows.length > 0
                      const expanded = expandable && weeklyExpandedIds.has(row.id)
                      return (
                        <Fragment key={row.id}>
                          {/* 행 역할은 표 그대로 두고, 펼치기는 이름 칸 안의 실제 버튼으로 한다(tr을 버튼으로 바꾸면 표 구조가 깨진다) */}
                          <tr className="border-b last:border-0 dark:border-zinc-700">
                            <td
                              className="sticky left-0 z-10 bg-white py-2 dark:bg-zinc-800 dark:text-zinc-200 whitespace-nowrap max-w-[7rem] truncate"
                              title={row.name}
                            >
                              {expandable ? (
                                <button
                                  type="button"
                                  aria-expanded={expanded}
                                  onClick={() => toggleWeeklyExpand(row.id)}
                                  className="inline-flex max-w-full items-center gap-0.5 rounded text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500"
                                >
                                  <ChevronDown
                                    size={14}
                                    aria-hidden="true"
                                    className={`shrink-0 transition-transform ${expanded ? '' : '-rotate-90'}`}
                                  />
                                  <span className="truncate">{row.name}</span>
                                </button>
                              ) : (
                                row.name
                              )}
                            </td>
                            {row.weekStats.map((stat, i) => (
                              <td
                                key={i}
                                className="py-2 text-right dark:text-zinc-200 whitespace-nowrap"
                              >
                                <div className="font-medium" aria-label={`${stat.total}시간 (평일 ${stat.weekday}, 휴일 ${stat.holiday})`}>
                                  {fmtH(stat.total)}
                                </div>
                                {/* 색만으로 구분하지 않게 "평·휴" 글자를 붙이고, 둘 다 0이면 줄을 숨긴다 */}
                                {stat.total > 0 && (
                                  <div className="text-xs text-gray-500 dark:text-zinc-400" aria-hidden="true">
                                    <span className="text-brand-700 dark:text-brand-400">평 {stat.weekday}</span>
                                    <span> · </span>
                                    <span className="text-orange-700 dark:text-orange-300">휴 {stat.holiday}</span>
                                  </div>
                                )}
                              </td>
                            ))}
                          </tr>
                          {expanded &&
                            memberRows!.map((m) => (
                              <tr
                                key={m.id}
                                className="border-b last:border-0 dark:border-zinc-700 bg-gray-50/60 dark:bg-zinc-900/30"
                              >
                                <td
                                  className="sticky left-0 z-10 bg-gray-50 py-2 pl-4 text-gray-700 dark:bg-zinc-900 dark:text-zinc-300 whitespace-nowrap max-w-[7rem] truncate"
                                  title={m.name}
                                >
                                  {m.name}
                                </td>
                                {m.weekStats.map((stat, i) => (
                                  <td
                                    key={i}
                                    className="py-2 text-right dark:text-zinc-200 whitespace-nowrap"
                                  >
                                    <div className="font-medium" aria-label={`${stat.total}시간 (평일 ${stat.weekday}, 휴일 ${stat.holiday})`}>
                                      {fmtH(stat.total)}
                                    </div>
                                    {stat.total > 0 && (
                                      <div className="text-xs text-gray-500 dark:text-zinc-400" aria-hidden="true">
                                        <span className="text-brand-700 dark:text-brand-400">평 {stat.weekday}</span>
                                        <span> · </span>
                                        <span className="text-orange-700 dark:text-orange-300">휴 {stat.holiday}</span>
                                      </div>
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
