'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useRouter } from 'next/navigation'
import DepartmentAffiliationView from '../components/team/DepartmentAffiliationView'
import SkeletonRows from '../components/ui/SkeletonRows'
import { PANEL_CLASS } from '../components/ui/Card'
import LoadError from '../components/ui/LoadError'

type DivisionDept = { id: string; name: string; divisionName: string }

/**
 * "내 소속" 진입점.
 * - 소속된 팀이 있으면 그 팀 페이지로 이동
 * - 팀 없이 부서 직속이면 그 부서 화면을 바로 보여줌
 * - 부장으로만 임명돼 있고 별도 소속이 없으면 해당 부서로 이동
 * - 부문장으로만 임명돼 있고 별도 소속이 없으면, 부문 산하 부서가 하나뿐이면 그 부서로 바로 이동하고
 *   여러 개면 선택할 수 있는 목록을 보여준다 (부문장은 부문 내 모든 부서의 캘린더를 열람할 수 있어야 함)
 * - 아무 소속도 없으면 안내 문구만 표시
 *
 * 여러 소속을 가진 사용자는 사이드바의 "내 소속" 하위 탭에서 다른 소속으로 바로 이동할 수 있다.
 */
export default function MyOrgEntryPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<'unassigned' | 'department' | 'divisionHeadOnly' | 'error'>(
    'unassigned'
  )
  // 소속이 없어도 전체 조직을 볼 수 있는 사람(마스터·총괄 관리자)에게는 조직 관리로 가는 길을 보여 준다
  const [canSeeAllOrgs, setCanSeeAllOrgs] = useState(false)
  const [directDeptId, setDirectDeptId] = useState<string | null>(null)
  const [divisionDepts, setDivisionDepts] = useState<DivisionDept[]>([])

  const init = useCallback(async () => {
    // 조회가 실패하면 "소속 없음"으로 보이지 않게 오류 화면으로 보낸다
    const fail = (error: unknown) => {
      console.error('내 소속 조회 실패', error)
      setStatus('error')
      setLoading(false)
    }
    {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      // 팀에 소속돼 있으면 바로 그 팀 페이지로 이동 (기존 UX 유지)
      const { data: myTeamData, error: teamError } = await supabase
        .from('team_members')
        .select('team_id')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(1)
      if (teamError) return fail(teamError)

      if (myTeamData && myTeamData.length > 0) {
        router.replace(`/team/${myTeamData[0].team_id}`)
        return
      }

      // 부서 직접 소속인지 확인
      const { data: myDeptData, error: deptError } = await supabase
        .from('department_memberships')
        .select('department_id')
        .eq('user_id', user.id)
        .limit(1)
      if (deptError) return fail(deptError)

      if (myDeptData && myDeptData.length > 0) {
        setDirectDeptId(myDeptData[0].department_id)
        setStatus('department')
        setLoading(false)
        return
      }

      // 팀/부서 직속 소속은 없지만 부장으로 임명된 경우 (보통은 임명 시 자동으로 부서 직속이 함께
      // 생기지만, 드문 예외 상황을 대비해 한 번 더 확인한다)
      const { data: headDept, error: headDeptError } = await supabase
        .from('departments')
        .select('id')
        .eq('head_user_id', user.id)
        .limit(1)
      if (headDeptError) return fail(headDeptError)
      if (headDept && headDept.length > 0) {
        router.replace(`/team/dept/${headDept[0].id}`)
        return
      }

      // 부문장인 경우: 부문 산하 부서들의 캘린더를 열람할 수 있어야 하므로
      // 부서가 하나뿐이면 바로 이동, 여러 개면 선택 목록을 보여준다.
      const { data: headDivisions, error: headDivError } = await supabase
        .from('divisions')
        .select('id, name')
        .eq('head_user_id', user.id)
      if (headDivError) return fail(headDivError)
      if (headDivisions && headDivisions.length > 0) {
        const deptResults = await Promise.all(
          headDivisions.map((d) =>
            supabase
              .from('departments')
              .select('id, name')
              .eq('division_id', d.id)
              .order('display_order', { ascending: true })
          )
        )
        const failed = deptResults.find((res) => res.error)
        if (failed) return fail(failed.error)
        const depts: DivisionDept[] = []
        deptResults.forEach((res, idx) => {
          ;(res.data || []).forEach((dept: any) => {
            depts.push({ id: dept.id, name: dept.name, divisionName: headDivisions[idx].name })
          })
        })

        if (depts.length === 1) {
          router.replace(`/team/dept/${depts[0].id}`)
          return
        }
        if (depts.length > 1) {
          setDivisionDepts(depts)
          setStatus('divisionHeadOnly')
          setLoading(false)
          return
        }
        // 부문에 부서가 하나도 없는 경우 아래 '소속 없음' 화면으로 자연스럽게 이어짐
      }

      const [{ data: profile, error: profileError }, { data: generalAdmin, error: adminError }] = await Promise.all([
        supabase.from('profiles').select('is_master').eq('id', user.id).maybeSingle(),
        supabase.from('general_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
      ])
      if (profileError || adminError) return fail(profileError || adminError)
      setCanSeeAllOrgs(!!profile?.is_master || !!generalAdmin)
      setStatus('unassigned')
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    // 조회 결과에 따라 화면 상태를 정하는 초기 조회라 effect에서 부른다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    init()
  }, [init])

  if (status === 'error') {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mb-3 sm:mb-6 dark:text-white">내 소속</h1>
          <LoadError
            message="소속 정보를 불러오지 못했어요."
            onRetry={() => {
              setLoading(true)
              init()
            }}
          />
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
        <div className="max-w-2xl mx-auto">
          <div
            className="h-6 w-20 rounded bg-gray-200 dark:bg-zinc-700 animate-pulse motion-reduce:animate-none mb-6"
            aria-hidden="true"
          />
          <div className={`${PANEL_CLASS} p-4`}>
            <SkeletonRows rows={3} label="내 소속" />
          </div>
        </div>
      </div>
    )
  }

  if (status === 'department' && directDeptId) {
    return <DepartmentAffiliationView departmentId={directDeptId} />
  }

  if (status === 'divisionHeadOnly') {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mb-1 dark:text-white">내 소속</h1>
          <p className="text-sm text-gray-500 dark:text-zinc-400 mb-6">
            총괄하시는 부문의 부서를 선택하면 해당 부서의 캘린더를 볼 수 있어요.
          </p>
          <div className={`${PANEL_CLASS} divide-y dark:divide-zinc-700`}>
            {divisionDepts.map((d) => (
              <button
                key={d.id}
                onClick={() => router.push(`/team/dept/${d.id}`)}
                className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-gray-50 dark:hover:bg-zinc-700/50 transition"
              >
                <div className="min-w-0">
                  <p className="font-medium text-sm dark:text-white truncate">{d.name}</p>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 truncate">
                    {d.divisionName}
                  </p>
                </div>
                <ChevronRight size={16} aria-hidden="true" className="text-gray-500 dark:text-zinc-400 shrink-0 ml-2" />
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mb-3 sm:mb-6 dark:text-white">내 소속</h1>
        <div className={`${PANEL_CLASS} p-8 text-center`}>
          <p className="text-sm text-gray-500 dark:text-zinc-400">
            소속된 조직이 없어요.
            <br />
            {canSeeAllOrgs ? '조직 관리에서 전체 부문·부서·팀을 볼 수 있어요.' : '관리자에게 조직 배정을 요청해 주세요.'}
          </p>
          {canSeeAllOrgs && (
            <Link
              href="/org"
              className="mt-4 inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold text-brand-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:ring-zinc-700 dark:hover:bg-zinc-800"
            >
              조직 관리로 가기
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
