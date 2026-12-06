'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import DepartmentAffiliationView from '../../../components/team/DepartmentAffiliationView'
import Button from '../../../components/ui/Button'
import { PANEL_CLASS } from '../../../components/ui/Card'

export default function DepartmentDetailPage() {
  const router = useRouter()
  const { id } = useParams()
  const departmentId = String(id)
  // null = 확인 중, true = 열람 가능, false = 접근 불가
  const [authorized, setAuthorized] = useState<boolean | null>(null)

  useEffect(() => {
    const checkAccess = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      // 권한 판정에 필요한 네 가지 조회를 동시에 실행한 뒤, 판정 순서는 이전과 같게 적용한다.
      const [{ data: profileData }, { data: generalAdminRow }, { data: dept }, { data: directMembership }] =
        await Promise.all([
          supabase.from('profiles').select('is_master').eq('id', user.id).single(),
          supabase.from('general_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
          supabase
            .from('departments')
            .select('id, head_user_id, division_id, divisions(head_user_id)')
            .eq('id', departmentId)
            .single(),
          supabase
            .from('department_memberships')
            .select('id')
            .eq('department_id', departmentId)
            .eq('user_id', user.id)
            .maybeSingle(),
        ])
      if (profileData?.is_master) {
        setAuthorized(true)
        return
      }
      if (generalAdminRow) {
        setAuthorized(true)
        return
      }
      if (!dept) {
        setAuthorized(false)
        return
      }

      if (dept.head_user_id === user.id) {
        setAuthorized(true)
        return
      }
      if ((dept as any).divisions?.head_user_id === user.id) {
        setAuthorized(true)
        return
      }

      setAuthorized(!!directMembership)
    }
    checkAccess()
  }, [departmentId])

  // 권한 확인 중에도 부서 화면과 같은 뼈대를 보여 빈 화면 → 뼈대로 두 번 깜빡이지 않게 한다
  if (authorized === null) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
        <div className="max-w-2xl lg:max-w-4xl mx-auto">
          <div className="mb-6">
            <div className="h-6 w-32 rounded bg-gray-200 dark:bg-zinc-700 animate-pulse motion-reduce:animate-none mb-2" aria-hidden="true" />
            <div className="h-4 w-40 rounded bg-gray-200 dark:bg-zinc-700 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
          </div>
          <div className={`${PANEL_CLASS} p-3 mb-4`}>
            <div className="h-80 rounded bg-gray-100 dark:bg-zinc-700/60 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
            <p className="sr-only" role="status">부서 정보를 불러오는 중입니다</p>
          </div>
        </div>
      </div>
    )
  }

  if (authorized === false) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
        <div className="max-w-2xl mx-auto">
          <div className={`${PANEL_CLASS} p-8 text-center`}>
            <p className="text-sm text-gray-500 dark:text-zinc-400">
              이 부서의 정보를 볼 수 있는 권한이 없어요.
            </p>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => router.push('/')}>
              근무기록으로 돌아가기
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return <DepartmentAffiliationView departmentId={departmentId} />
}
