'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from 'next/navigation'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Button from '../components/ui/Button'
import { FIELD_CLASS } from '../components/ui/field'
import { PANEL_CLASS } from '../components/ui/Card'
import LoadError from '../components/ui/LoadError'
import SkeletonRows from '../components/ui/SkeletonRows'

export default function AdminPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  // window.confirm 대신 쓰는 확인창 상태 (approval/page.tsx와 같은 패턴)
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string
    description?: string
    confirmLabel?: string
    tone?: 'danger' | 'normal'
    onConfirm: () => void
  } | null>(null)
  const [profiles, setProfiles] = useState<any[]>([])
  const [generalAdminIds, setGeneralAdminIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [holidays, setHolidays] = useState<any[]>([])
  const [newHolidayDate, setNewHolidayDate] = useState('')
  const [newHolidayName, setNewHolidayName] = useState('')
  const [testEmail, setTestEmail] = useState('')
  const [testName, setTestName] = useState('')
  const [creatingTestUser, setCreatingTestUser] = useState(false)
  // 마스터 확인이 끝나기 전에는 관리 화면을 그리지 않는다(마스터가 아닌 사람에게 잠깐이라도 보이지 않게)
  const [checkingAccess, setCheckingAccess] = useState(true)
  // 조회 중·실패를 "0명"·"공휴일 없음"과 구분한다
  const [profilesStatus, setProfilesStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [holidaysStatus, setHolidaysStatus] = useState<'loading' | 'error' | 'ready'>('loading')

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

      // 마스터 계정 확인
      const { data: profileData } = await supabase
        .from('profiles')
        .select('is_master')
        .eq('id', user.id)
        .single()
      if (!profileData?.is_master) {
        router.push('/')
        return
      }
      setCheckingAccess(false)
      fetchProfiles()
      fetchHolidays()
    }
    getUser()
  }, [])

  const fetchProfiles = async () => {
    const [{ data, error }, { data: generalAdminRows, error: adminError }] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, email, name, is_master, total_vacation')
        .order('email', { ascending: true }),
      supabase.from('general_admins').select('user_id'),
    ])
    if (error || adminError) {
      console.error('회원 목록 조회 실패', error || adminError)
      setProfilesStatus('error')
      return
    }
    setGeneralAdminIds(new Set((generalAdminRows || []).map((r: any) => r.user_id)))
    setProfiles(data || [])
    setProfilesStatus('ready')
  }
  const fetchHolidays = async () => {
    const { data, error } = await supabase
      .from('substitute_holidays')
      .select('*')
      .order('date', { ascending: true })
    if (error) {
      console.error('대체공휴일 조회 실패', error)
      setHolidaysStatus('error')
      return
    }
    setHolidays(data || [])
    setHolidaysStatus('ready')
  }
  const handleDelete = async (profile: any) => {
    if (profile.is_master) {
      setMessage('마스터 계정은 삭제할 수 없어요.')
      return
    }
    setLoading(true)

    // work_logs/vacations/remote_works/commute_plans/team_members/team_requests는
    // profiles(id)를 ON DELETE CASCADE로 참조하므로 /api/admin/delete-user가
    // profiles를 지우면 함께 정리된다. 여기서 미리 하나씩 지울 필요가 없다.
    const res = await fetch('/api/admin/delete-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: profile.id }),
    })
    const data = await res.json()

    if (!res.ok || data.error) {
      setMessage('삭제 실패: ' + (data.error || '알 수 없는 오류'))
    } else {
      setMessage(`${profile.name || profile.email} 회원이 탈퇴됐어요.`)
      fetchProfiles()
    }

    setLoading(false)
  }

  const confirmDelete = (profile: any) => {
    if (profile.is_master) {
      setMessage('마스터 계정은 삭제할 수 없어요.')
      return
    }
    setPendingConfirm({
      title: `"${profile.name || profile.email}" 회원을 강제 탈퇴시킬까요?`,
      description: '모든 데이터가 삭제되며 복구할 수 없어요.',
      confirmLabel: '탈퇴시키기',
      tone: 'danger',
      onConfirm: () => {
        setPendingConfirm(null)
        handleDelete(profile)
      },
    })
  }

  const handleToggleMaster = async (profile: any) => {
    const { error } = await supabase.from('profiles').update({ is_master: !profile.is_master }).eq('id', profile.id)
    if (error) {
      console.error('마스터 권한 변경 실패', error)
      setMessage('마스터 권한을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.')
      return
    }
    setMessage(`${profile.name || profile.email} 님을 ${profile.is_master ? '마스터에서 해제했어요.' : '마스터로 지정했어요.'}`)
    fetchProfiles()
  }

  // 마스터는 회원 탈퇴·비밀번호 초기화까지 할 수 있는 최고 권한이라, 한 번 잘못 눌러 바뀌지 않게 확인을 거친다
  const confirmToggleMaster = (profile: any) => {
    if (profile.id === user?.id) {
      setMessage('본인의 마스터 권한은 변경할 수 없어요.')
      return
    }
    const name = profile.name || profile.email
    setPendingConfirm(
      profile.is_master
        ? {
            title: `${name} 님을 마스터에서 해제할까요?`,
            description: '회원 관리와 대체공휴일 관리 화면을 더 이상 쓸 수 없게 돼요.',
            confirmLabel: '마스터 해제',
            tone: 'danger',
            onConfirm: () => {
              setPendingConfirm(null)
              handleToggleMaster(profile)
            },
          }
        : {
            title: `${name} 님을 마스터로 지정할까요?`,
            description: '회원 강제 탈퇴, 비밀번호 초기화, 권한 변경을 모두 할 수 있게 돼요.',
            confirmLabel: '마스터로 지정',
            onConfirm: () => {
              setPendingConfirm(null)
              handleToggleMaster(profile)
            },
          }
    )
  }

  // 총괄 관리자는 전 조직의 결재·대시보드를 볼 수 있어 마스터와 같은 방식으로 확인한다
  const confirmToggleGeneralAdmin = (profile: any) => {
    const name = profile.name || profile.email
    const isCurrent = generalAdminIds.has(profile.id)
    setPendingConfirm({
      title: isCurrent ? `${name} 님을 총괄 관리자에서 해제할까요?` : `${name} 님을 총괄 관리자로 지정할까요?`,
      description: isCurrent
        ? '전체 조직의 결재와 대시보드를 더 이상 볼 수 없게 돼요.'
        : '전체 조직의 결재와 대시보드를 볼 수 있게 돼요.',
      confirmLabel: isCurrent ? '총괄 관리자 해제' : '총괄 관리자로 지정',
      tone: isCurrent ? 'danger' : 'normal',
      onConfirm: () => {
        setPendingConfirm(null)
        handleToggleGeneralAdmin(profile)
      },
    })
  }

  const handleToggleGeneralAdmin = async (profile: any) => {
    const isCurrentlyGeneralAdmin = generalAdminIds.has(profile.id)
    if (isCurrentlyGeneralAdmin) {
      const { error } = await supabase.from('general_admins').delete().eq('user_id', profile.id)
      if (error) {
        setMessage('총괄 관리자 해제 실패: ' + error.message)
        return
      }
    } else {
      const { error } = await supabase
        .from('general_admins')
        .insert({ user_id: profile.id, created_by: user?.id })
      if (error) {
        setMessage('총괄 관리자 지정 실패: ' + error.message)
        return
      }
    }
    setMessage(
      `${profile.name || profile.email} 님을 ${isCurrentlyGeneralAdmin ? '총괄 관리자에서 해제했어요.' : '총괄 관리자로 지정했어요.'}`
    )
    fetchProfiles()
  }

  const handleCreateTestUser = async () => {
    if (!testEmail.trim()) {
      setMessage('이메일을 입력해주세요.')
      return
    }
    setCreatingTestUser(true)
    setMessage('')

    const res = await fetch('/api/admin/create-test-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail.trim(), name: testName.trim() || undefined }),
    })
    const data = await res.json()

    if (!res.ok || data.error) {
      setMessage('테스트 계정 생성 실패: ' + (data.error || '알 수 없는 오류'))
    } else {
      setMessage(`테스트 계정이 생성됐어요! 이메일: ${data.email} / 비밀번호: ${data.password}`)
      setTestEmail('')
      setTestName('')
      fetchProfiles()
    }
    setCreatingTestUser(false)
  }

  const handleResetPassword = async (profile: any) => {
    const res = await fetch('/api/admin/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: profile.id }),
    })
    const data = await res.json()

    if (data.error) {
      setMessage('초기화 실패: ' + data.error)
    } else {
      setMessage(`임시 비밀번호: ${data.tempPassword} (사용자에게 전달해주세요)`)
    }
  }

  const confirmResetPassword = (profile: any) => {
    setPendingConfirm({
      title: `"${profile.name || profile.email}" 의 비밀번호를 초기화할까요?`,
      confirmLabel: '초기화',
      onConfirm: () => {
        setPendingConfirm(null)
        handleResetPassword(profile)
      },
    })
  }

  const handleAddHoliday = async () => {
    if (!newHolidayDate || !newHolidayName) {
      setMessage('날짜와 이름을 모두 입력해주세요.')
      return
    }
    const { error } = await supabase
      .from('substitute_holidays')
      .insert({ date: newHolidayDate, name: newHolidayName })
    if (error) setMessage('추가 실패: ' + error.message)
    else {
      setMessage('대체공휴일이 추가됐어요!')
      setNewHolidayDate('')
      setNewHolidayName('')
      fetchHolidays()
    }
  }

  const handleDeleteHoliday = async (id: string) => {
    await supabase.from('substitute_holidays').delete().eq('id', id)
    fetchHolidays()
  }
  if (checkingAccess) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
        <div className="max-w-2xl mx-auto">
          <div className={`${PANEL_CLASS} p-4`}>
            <SkeletonRows rows={4} label="관리 화면" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
      <div className="max-w-2xl mx-auto">
        {/* 헤더 */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-semibold tracking-tight dark:text-white">관리</h1>
          <button
            onClick={() => router.push('/mypage')}
            className="text-sm text-gray-500 dark:text-zinc-400 hover:underline"
          >
            ← 마이페이지
          </button>
        </div>

        {message && (
          <div className="bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400 text-sm rounded-lg p-3 mb-4 text-center">
            {message}
          </div>
        )}

        {/* 테스트 계정 생성 (이메일 인증 없이 즉시 로그인 가능한 계정을 만든다) */}
        <div className={`${PANEL_CLASS} p-4 mb-4`}>
          <h2 className="font-semibold mb-1 dark:text-white">테스트 계정 생성</h2>
          <p className="text-xs text-gray-500 dark:text-zinc-400 mb-3">
            이메일 인증 없이 바로 로그인 가능한 계정을 만들어요. 테스트 용도로만 사용해주세요.
          </p>
          <div className="flex gap-2 flex-wrap">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="이메일 (예: test1@example.com)"
              aria-label="테스트 계정 이메일"
              className={`flex-1 min-w-[180px] ${FIELD_CLASS}`}
            />
            <input
              type="text"
              value={testName}
              onChange={(e) => setTestName(e.target.value)}
              placeholder="이름 (선택)"
              aria-label="테스트 계정 이름 (선택)"
              className={`flex-1 min-w-[120px] ${FIELD_CLASS}`}
            />
            <Button onClick={handleCreateTestUser} disabled={creatingTestUser}>
              {creatingTestUser ? '생성 중...' : '생성'}
            </Button>
          </div>
        </div>

        {/* 회원 목록 */}
        <div className={`${PANEL_CLASS} p-4`}>
          <h2 className="font-semibold mb-3 dark:text-white">
            전체 회원{profilesStatus === 'ready' && ` (${profiles.length}명)`}
          </h2>
          {profilesStatus === 'loading' && <SkeletonRows rows={4} label="회원 목록" />}
          {profilesStatus === 'error' && (
            <LoadError
              message="회원 목록을 불러오지 못했어요."
              onRetry={() => {
                setProfilesStatus('loading')
                fetchProfiles()
              }}
            />
          )}
          {profilesStatus === 'ready' && profiles.map((profile) => (
            <div
              key={profile.id}
              className="flex justify-between items-center py-3 border-b dark:border-zinc-700 last:border-0"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm dark:text-zinc-200">
                    {profile.name || '이름 미설정'}
                  </span>
                  {profile.is_master && (
                    <span className="text-[11px] bg-gray-700 dark:bg-zinc-600 text-white px-2 py-0.5 rounded-full">
                      마스터
                    </span>
                  )}
                  {generalAdminIds.has(profile.id) && (
                    <span className="text-[11px] bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400 px-2 py-0.5 rounded-full">
                      총괄 관리자
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-zinc-400">{profile.email}</p>
              </div>
              <div className="flex gap-2 flex-wrap justify-end">
                <button
                  onClick={() => confirmToggleMaster(profile)}
                  className={`text-xs px-2 py-1 rounded-lg ${
                    profile.is_master
                      ? 'bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300 hover:bg-gray-200'
                      : 'bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-400 hover:bg-red-100'
                  }`}
                >
                  {profile.is_master ? '마스터 해제' : '마스터 지정'}
                </button>
                <button
                  onClick={() => confirmToggleGeneralAdmin(profile)}
                  className={`text-xs px-2 py-1 rounded-lg ${
                    generalAdminIds.has(profile.id)
                      ? 'bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300 hover:bg-gray-200'
                      : 'bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400 hover:bg-brand-100'
                  }`}
                >
                  {generalAdminIds.has(profile.id) ? '총괄 관리자 해제' : '총괄 관리자 지정'}
                </button>
                {!profile.is_master && (
                  <>
                    <button
                      onClick={() => confirmResetPassword(profile)}
                      className="text-xs px-2 py-1 rounded-lg bg-yellow-50 dark:bg-yellow-950 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-100"
                    >
                      비밀번호 초기화
                    </button>
                    <button
                      onClick={() => confirmDelete(profile)}
                      disabled={loading}
                      className="text-xs px-2 py-1 rounded-lg bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300 hover:bg-gray-200"
                    >
                      강제 탈퇴
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
          {/* 대체공휴일 관리 */}
          <div className={`${PANEL_CLASS} p-4 mt-4`}>
            <h2 className="font-semibold mb-3 dark:text-white">대체공휴일 관리</h2>

            {/* 추가 — 좁은 화면에서는 세로로 쌓아 추가 버튼이 화면 밖으로 밀리지 않게 한다 */}
            <div className="flex flex-col sm:flex-row gap-2 mb-4">
              <input
                type="date"
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
                aria-label="대체공휴일 날짜"
                className={`sm:flex-1 min-w-0 ${FIELD_CLASS}`}
              />
              <input
                type="text"
                value={newHolidayName}
                onChange={(e) => setNewHolidayName(e.target.value)}
                placeholder="명칭 (예: 광복절 대체)"
                aria-label="대체공휴일 명칭"
                className={`sm:flex-1 min-w-0 ${FIELD_CLASS}`}
              />
              <Button variant="tint" onClick={handleAddHoliday}>추가</Button>
            </div>

            {/* 목록 */}
            {holidaysStatus === 'loading' ? (
              <SkeletonRows rows={2} label="대체공휴일 목록" />
            ) : holidaysStatus === 'error' ? (
              <LoadError
                message="대체공휴일 목록을 불러오지 못했어요."
                onRetry={() => {
                  setHolidaysStatus('loading')
                  fetchHolidays()
                }}
              />
            ) : holidays.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-zinc-400">
                등록된 대체공휴일이 없어요.
              </p>
            ) : (
              holidays.map((h) => (
                <div
                  key={h.id}
                  className="flex justify-between items-center py-2 border-b dark:border-zinc-700 last:border-0"
                >
                  <div>
                    <span className="text-sm font-medium dark:text-zinc-200">{h.date}</span>
                    <span className="text-xs text-gray-500 dark:text-zinc-400 ml-2">{h.name}</span>
                  </div>
                  <button
                    onClick={() => handleDeleteHoliday(h.id)}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline"
                  >
                    삭제
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!pendingConfirm}
        tone={pendingConfirm?.tone ?? 'normal'}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description}
        confirmLabel={pendingConfirm?.confirmLabel}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => pendingConfirm?.onConfirm()}
      />
    </div>
  )
}
