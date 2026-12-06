'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from 'next/navigation'
import dayjs from 'dayjs'
import 'dayjs/locale/ko'
import { Copy, MoreVertical } from 'lucide-react'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Toast, { type ToastTone } from '../components/ui/Toast'
import { FIELD_CLASS } from '../components/ui/field'
import { PANEL_CLASS } from '../components/ui/Card'
import LoadError from '../components/ui/LoadError'
import SkeletonRows from '../components/ui/SkeletonRows'
import { useDialogA11y } from '../components/ui/useDialogA11y'

// 화면에 보이는 이름. 이름이 없으면 이메일을 쓴다.
const displayName = (profile: any) => profile.name || profile.email

export default function AdminPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  // 회원 행의 ⋮ 메뉴(비밀번호 초기화·강제 탈퇴) — 한 번에 하나만 펼친다
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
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
  // 처리 중인 회원 id. 그 회원의 버튼을 잠가 연타로 두 번 실행되지 않게 한다(비밀번호 초기화가 두 번 되면
  // 처음 받은 임시 비밀번호가 무효가 된다).
  const [busyId, setBusyId] = useState<string | null>(null)
  // 결과 알림. 예전에는 화면 맨 위의 보라 배너 하나로 성공과 실패를 같은 색으로 보여 줘서, 아래쪽에서 한 일의
  // 결과가 화면 밖에 떴고 화면 낭독기에도 읽히지 않았다.
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null)
  const notify = (text: string, tone: ToastTone = 'success') => setToast({ text, tone })
  // 비밀번호 초기화 결과. 누구의 임시 비밀번호인지와 복사 버튼을 함께 보여 주고, 닫으면 지운다.
  const [tempPassword, setTempPassword] = useState<{ name: string; password: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [holidays, setHolidays] = useState<any[]>([])
  const [newHolidayDate, setNewHolidayDate] = useState('')
  const [newHolidayName, setNewHolidayName] = useState('')
  // 공휴일 입력 검증 문구는 입력칸 바로 아래에 둔다(예전에는 화면 맨 위에 떠서 모바일에서 보이지 않았다)
  const [holidayError, setHolidayError] = useState('')
  const [addingHoliday, setAddingHoliday] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [testName, setTestName] = useState('')
  const [creatingTestUser, setCreatingTestUser] = useState(false)
  // 마스터 확인이 끝나기 전에는 관리 화면을 그리지 않는다(마스터가 아닌 사람에게 잠깐이라도 보이지 않게)
  const [checkingAccess, setCheckingAccess] = useState(true)
  // 조회 중·실패를 "0명"·"공휴일 없음"과 구분한다
  const [profilesStatus, setProfilesStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [holidaysStatus, setHolidaysStatus] = useState<'loading' | 'error' | 'ready'>('loading')

  const closeTempPassword = () => {
    setTempPassword(null)
    setCopied(false)
  }
  const tempPasswordRef = useDialogA11y(!!tempPassword, closeTempPassword)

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
      supabase.from('profiles').select('id, email, name, is_master, total_vacation'),
      supabase.from('general_admins').select('user_id'),
    ])
    if (error || adminError) {
      console.error('회원 목록 조회 실패', error || adminError)
      setProfilesStatus('error')
      return
    }
    setGeneralAdminIds(new Set((generalAdminRows || []).map((r: any) => r.user_id)))
    // 사람을 찾을 때는 이메일보다 이름으로 찾으므로 이름순으로 둔다
    setProfiles([...(data || [])].sort((a, b) => displayName(a).localeCompare(displayName(b), 'ko')))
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

  // 관리자 API 호출. 서버 오류는 JSON이 아닐 수 있어(HTML 500 등) 파싱 실패도 받아 낸다.
  const postAdmin = async (path: string, body: unknown) => {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`)
    return data
  }

  const handleDelete = async (profile: any) => {
    setBusyId(profile.id)
    // work_logs/vacations/remote_works/commute_plans/team_members/team_requests는
    // profiles(id)를 ON DELETE CASCADE로 참조하므로 /api/admin/delete-user가
    // profiles를 지우면 함께 정리된다. 여기서 미리 하나씩 지울 필요가 없다.
    try {
      await postAdmin('/api/admin/delete-user', { userId: profile.id })
      notify(`${displayName(profile)} 님을 탈퇴시켰어요.`)
      fetchProfiles()
    } catch (e) {
      console.error('회원 탈퇴 실패', e)
      notify('탈퇴시키지 못했어요. 잠시 후 다시 시도해 주세요.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = (profile: any) => {
    if (profile.is_master) {
      notify('마스터 계정은 탈퇴시킬 수 없어요.', 'error')
      return
    }
    setPendingConfirm({
      title: `${displayName(profile)} 님을 강제 탈퇴시킬까요?`,
      description: '근무기록·휴가·원격근무 기록까지 모두 삭제되며 복구할 수 없어요.',
      confirmLabel: '탈퇴시키기',
      tone: 'danger',
      onConfirm: () => {
        setPendingConfirm(null)
        handleDelete(profile)
      },
    })
  }

  const handleToggleMaster = async (profile: any) => {
    setBusyId(profile.id)
    const { error } = await supabase.from('profiles').update({ is_master: !profile.is_master }).eq('id', profile.id)
    setBusyId(null)
    if (error) {
      console.error('마스터 권한 변경 실패', error)
      notify('마스터 권한을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.', 'error')
      return
    }
    notify(`${displayName(profile)} 님을 ${profile.is_master ? '마스터에서 해제했어요.' : '마스터로 지정했어요.'}`)
    fetchProfiles()
  }

  // 마스터는 회원 탈퇴·비밀번호 초기화까지 할 수 있는 최고 권한이라, 한 번 잘못 눌러 바뀌지 않게 확인을 거친다
  const confirmToggleMaster = (profile: any) => {
    if (profile.id === user?.id) {
      notify('본인의 마스터 권한은 바꿀 수 없어요.', 'error')
      return
    }
    const name = displayName(profile)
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
    const name = displayName(profile)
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
    setBusyId(profile.id)
    const { error } = isCurrentlyGeneralAdmin
      ? await supabase.from('general_admins').delete().eq('user_id', profile.id)
      : await supabase.from('general_admins').insert({ user_id: profile.id, created_by: user?.id })
    setBusyId(null)
    if (error) {
      console.error('총괄 관리자 변경 실패', error)
      notify('총괄 관리자 권한을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.', 'error')
      return
    }
    notify(
      `${displayName(profile)} 님을 ${isCurrentlyGeneralAdmin ? '총괄 관리자에서 해제했어요.' : '총괄 관리자로 지정했어요.'}`
    )
    fetchProfiles()
  }

  const handleCreateTestUser = async () => {
    if (!testEmail.trim()) {
      notify('테스트 계정 이메일을 입력해 주세요.', 'error')
      return
    }
    setCreatingTestUser(true)
    try {
      const data = await postAdmin('/api/admin/create-test-user', {
        email: testEmail.trim(),
        name: testName.trim() || undefined,
      })
      setTempPassword({ name: `테스트 계정 ${data.email}`, password: data.password })
      setTestEmail('')
      setTestName('')
      fetchProfiles()
    } catch (e) {
      console.error('테스트 계정 생성 실패', e)
      notify('테스트 계정을 만들지 못했어요. 이미 있는 이메일인지 확인해 주세요.', 'error')
    } finally {
      setCreatingTestUser(false)
    }
  }

  const handleResetPassword = async (profile: any) => {
    setBusyId(profile.id)
    try {
      const data = await postAdmin('/api/admin/reset-password', { userId: profile.id })
      setTempPassword({ name: `${displayName(profile)} 님`, password: data.tempPassword })
    } catch (e) {
      console.error('비밀번호 초기화 실패', e)
      notify('비밀번호를 초기화하지 못했어요. 잠시 후 다시 시도해 주세요.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const confirmResetPassword = (profile: any) => {
    setPendingConfirm({
      title: `${displayName(profile)} 님의 비밀번호를 초기화할까요?`,
      description: '지금 비밀번호는 바로 쓸 수 없게 되고 임시 비밀번호가 만들어져요. 임시 비밀번호는 본인에게 직접 전달해 주세요.',
      confirmLabel: '초기화',
      onConfirm: () => {
        setPendingConfirm(null)
        handleResetPassword(profile)
      },
    })
  }

  const copyTempPassword = async () => {
    if (!tempPassword) return
    try {
      await navigator.clipboard.writeText(tempPassword.password)
      setCopied(true)
    } catch {
      notify('복사하지 못했어요. 직접 선택해 복사해 주세요.', 'error')
    }
  }

  const handleAddHoliday = async () => {
    if (!newHolidayDate || !newHolidayName.trim()) {
      setHolidayError('날짜와 명칭을 모두 입력해 주세요.')
      return
    }
    if (holidays.some((h) => h.date === newHolidayDate)) {
      setHolidayError('이미 등록된 날짜예요.')
      return
    }
    setHolidayError('')
    setAddingHoliday(true)
    const { error } = await supabase
      .from('substitute_holidays')
      .insert({ date: newHolidayDate, name: newHolidayName.trim() })
    setAddingHoliday(false)
    if (error) {
      console.error('대체공휴일 추가 실패', error)
      setHolidayError('추가하지 못했어요. 잠시 후 다시 시도해 주세요.')
      return
    }
    notify(`${dayjs(newHolidayDate).format('M월 D일')} 대체공휴일을 추가했어요.`)
    setNewHolidayDate('')
    setNewHolidayName('')
    fetchHolidays()
  }

  const restoreHoliday = async (h: any) => {
    setToast(null)
    const { error } = await supabase.from('substitute_holidays').insert({ date: h.date, name: h.name })
    if (error) {
      console.error('대체공휴일 되돌리기 실패', error)
      notify('되돌리지 못했어요. 직접 다시 추가해 주세요.', 'error')
      return
    }
    fetchHolidays()
  }

  // 대체공휴일은 근무시간 계산에 바로 들어가는 값이라, 지운 뒤 되돌릴 수 있게 한다
  const [deletedHoliday, setDeletedHoliday] = useState<any | null>(null)
  const handleDeleteHoliday = async (h: any) => {
    const { error } = await supabase.from('substitute_holidays').delete().eq('id', h.id)
    if (error) {
      console.error('대체공휴일 삭제 실패', error)
      notify('삭제하지 못했어요. 잠시 후 다시 시도해 주세요.', 'error')
      return
    }
    setDeletedHoliday(h)
    notify(`${dayjs(h.date).format('M월 D일')} 대체공휴일을 지웠어요.`, 'info')
    fetchHolidays()
  }

  // 지난 연도 항목이 계속 쌓이지 않게 연도별로 묶고, 올해 이전은 접어 둔다
  const thisYear = dayjs().year()
  const holidayYears = Array.from(new Set(holidays.map((h) => dayjs(h.date).year()))).sort((a, b) => b - a)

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
        {/* 헤더 — 메뉴 이름과 같게 "회원 관리" */}
        <div className="flex justify-between items-center mb-3 sm:mb-6">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight dark:text-white">회원 관리</h1>
          <button
            onClick={() => router.push('/mypage')}
            className="relative inline-flex min-h-6 items-center text-sm text-gray-600 dark:text-zinc-400 hover:underline before:absolute before:-inset-y-2.5 before:-inset-x-1 before:content-['']"
          >
            ← 마이페이지
          </button>
        </div>

        {/* 회원 목록 */}
        <section className={`${PANEL_CLASS} p-4 mb-4`}>
          <h2 className="font-semibold mb-1 dark:text-white">
            전체 회원{profilesStatus === 'ready' && ` (${profiles.length}명)`}
          </h2>
          <p className="text-xs text-gray-600 dark:text-zinc-400 mb-3">
            마스터는 이 화면에서 회원·권한을 관리하고, 총괄 관리자는 전체 조직의 결재와 대시보드를 볼 수 있어요.
          </p>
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
          {profilesStatus === 'ready' &&
            profiles.map((profile) => {
              const name = displayName(profile)
              const busy = busyId === profile.id
              return (
                <div
                  key={profile.id}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between py-3 border-b border-gray-100 dark:border-zinc-700 last:border-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-sm text-gray-900 dark:text-zinc-100">
                        {profile.name || '이름 미설정'}
                      </span>
                      {profile.is_master && <Badge tone="neutral">마스터</Badge>}
                      {generalAdminIds.has(profile.id) && <Badge tone="info">총괄 관리자</Badge>}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-zinc-400 truncate">{profile.email}</p>
                  </div>
                  {/* 권한 바꾸기는 보조 버튼, 되돌릴 수 없는 탈퇴만 위험 색. 버튼 이름에 대상자를 넣어 화면 낭독기가
                      "마스터 지정"만 아홉 번 읽지 않게 한다. */}
                  <div className="flex flex-wrap gap-1.5 sm:justify-end">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => confirmToggleMaster(profile)}
                      aria-label={`${name} ${profile.is_master ? '마스터 해제' : '마스터 지정'}`}
                    >
                      {profile.is_master ? '마스터 해제' : '마스터 지정'}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => confirmToggleGeneralAdmin(profile)}
                      aria-label={`${name} ${generalAdminIds.has(profile.id) ? '총괄 관리자 해제' : '총괄 관리자 지정'}`}
                    >
                      {generalAdminIds.has(profile.id) ? '총괄 관리자 해제' : '총괄 관리자 지정'}
                    </Button>
                    {/* 가끔 쓰는 계정 조작은 ⋮ 메뉴로 묶어 한 줄에 버튼 네 개가 넘치지 않게 한다 */}
                    {!profile.is_master && (
                      <RowMenu
                        name={name}
                        open={openMenuId === profile.id}
                        disabled={busy}
                        onOpenChange={(open) => setOpenMenuId(open ? profile.id : null)}
                        items={[
                          { label: '비밀번호 초기화', onClick: () => confirmResetPassword(profile) },
                          { label: '강제 탈퇴', danger: true, onClick: () => confirmDelete(profile) },
                        ]}
                      />
                    )}
                  </div>
                </div>
              )
            })}
        </section>

        {/* 대체공휴일 관리 — 회원 목록과 별개 카드(예전에는 회원 카드 안에 들어가 회원 목록의 일부처럼 읽혔다) */}
        <section className={`${PANEL_CLASS} p-4 mb-4`}>
          <h2 className="font-semibold mb-1 dark:text-white">대체공휴일 관리</h2>
          <p className="text-xs text-gray-600 dark:text-zinc-400 mb-3">
            여기에 등록한 날은 모든 화면에서 휴일로 계산돼요.
          </p>

          {/* 추가 — 좁은 화면에서는 세로로 쌓아 추가 버튼이 화면 밖으로 밀리지 않게 한다 */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="date"
              value={newHolidayDate}
              onChange={(e) => setNewHolidayDate(e.target.value)}
              aria-label="대체공휴일 날짜"
              aria-invalid={holidayError && !newHolidayDate ? true : undefined}
              aria-describedby={holidayError ? 'holiday-error' : undefined}
              className={`sm:flex-1 min-w-0 ${FIELD_CLASS}`}
            />
            <input
              type="text"
              value={newHolidayName}
              onChange={(e) => setNewHolidayName(e.target.value)}
              placeholder="명칭 (예: 광복절 대체)"
              aria-label="대체공휴일 명칭"
              aria-invalid={holidayError && !newHolidayName.trim() ? true : undefined}
              aria-describedby={holidayError ? 'holiday-error' : undefined}
              className={`sm:flex-1 min-w-0 ${FIELD_CLASS}`}
            />
            <Button variant="tint" onClick={handleAddHoliday} disabled={addingHoliday} className="whitespace-nowrap">
              {addingHoliday ? '추가 중...' : '추가'}
            </Button>
          </div>
          {holidayError && (
            <p id="holiday-error" role="alert" className="mt-1.5 text-sm text-red-600 dark:text-red-400">
              {holidayError}
            </p>
          )}

          {/* 목록 */}
          <div className="mt-4">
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
              <p className="text-sm text-gray-500 dark:text-zinc-400">등록된 대체공휴일이 없어요.</p>
            ) : (
              holidayYears.map((year) => {
                const list = holidays.filter((h) => dayjs(h.date).year() === year)
                const rows = list.map((h) => (
                  <div
                    key={h.id}
                    className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-zinc-700 last:border-0"
                  >
                    <div>
                      <span className="text-sm font-medium tabular-nums text-gray-900 dark:text-zinc-200">
                        {dayjs(h.date).locale('ko').format('M월 D일 (ddd)')}
                      </span>
                      <span className="text-sm text-gray-600 dark:text-zinc-400 ml-2">{h.name}</span>
                    </div>
                    <button
                      onClick={() => handleDeleteHoliday(h)}
                      aria-label={`${dayjs(h.date).format('M월 D일')} ${h.name} 삭제`}
                      className="relative inline-flex min-h-6 items-center text-sm text-red-700 dark:text-red-400 hover:underline before:absolute before:-inset-y-2.5 before:-inset-x-2 before:content-['']"
                    >
                      삭제
                    </button>
                  </div>
                ))
                return year >= thisYear ? (
                  <div key={year} className="mb-2">
                    <p className="text-xs font-medium text-gray-600 dark:text-zinc-400 mt-2">{year}년</p>
                    {rows}
                  </div>
                ) : (
                  <details key={year} className="mb-2 group">
                    <summary className="cursor-pointer text-xs font-medium text-gray-600 dark:text-zinc-400 mt-2 py-1">
                      {year}년 ({list.length}개)
                    </summary>
                    {rows}
                  </details>
                )
              })
            )}
          </div>
        </section>

        {/* 테스트 계정 생성 — 드물게 쓰는 기능이라 맨 아래에 둔다 (이메일 인증 없이 즉시 로그인 가능한 계정) */}
        <section className={`${PANEL_CLASS} p-4`}>
          <h2 className="font-semibold mb-1 dark:text-white">테스트 계정 생성</h2>
          <p className="text-xs text-gray-600 dark:text-zinc-400 mb-3">
            이메일 인증 없이 바로 로그인 가능한 계정을 만들어요. 테스트 용도로만 사용해 주세요.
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
            <Button variant="secondary" onClick={handleCreateTestUser} disabled={creatingTestUser}>
              {creatingTestUser ? '생성 중...' : '생성'}
            </Button>
          </div>
        </section>
      </div>

      {/* 임시 비밀번호 결과 — 누구의 것인지 밝히고 복사할 수 있게 한다. 닫으면 화면에서 지운다(어깨너머 노출 방지). */}
      {tempPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/70 p-4 backdrop-blur-[6px]">
          <div
            ref={tempPasswordRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="temp-password-title"
            tabIndex={-1}
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl outline-none animate-dialog-in dark:bg-zinc-800"
          >
            <h2 id="temp-password-title" className="text-lg font-semibold text-gray-900 dark:text-white">
              {tempPassword.name}의 임시 비밀번호
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-zinc-400">
              본인에게 직접 전달해 주세요. 이 창을 닫으면 다시 볼 수 없어요.
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 ring-1 ring-inset ring-gray-200 dark:bg-zinc-900 dark:ring-zinc-700">
              <code className="flex-1 select-all break-all font-mono text-base text-gray-900 dark:text-zinc-100">
                {tempPassword.password}
              </code>
              <Button size="sm" variant="secondary" onClick={copyTempPassword} className="shrink-0">
                <Copy size={14} aria-hidden="true" />
                {copied ? '복사됨' : '복사'}
              </Button>
            </div>
            <Button fullWidth className="mt-5" onClick={closeTempPassword}>
              확인
            </Button>
          </div>
        </div>
      )}

      <Toast
        message={toast?.text ?? null}
        tone={toast?.tone}
        action={
          deletedHoliday && toast?.tone === 'info'
            ? {
                label: '되돌리기',
                onClick: () => {
                  const h = deletedHoliday
                  setDeletedHoliday(null)
                  restoreHoliday(h)
                },
              }
            : undefined
        }
        onClose={() => {
          setToast(null)
          setDeletedHoliday(null)
        }}
      />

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

/** 회원 행 오른쪽의 ⋮ 메뉴. 조직 화면 구성원 메뉴와 같은 모양·동작(Esc·바깥 누르면 닫힘). */
function RowMenu({
  name,
  open,
  disabled,
  onOpenChange,
  items,
}: {
  name: string
  open: boolean
  disabled?: boolean
  onOpenChange: (open: boolean) => void
  items: { label: string; danger?: boolean; onClick: () => void }[]
}) {
  return (
    <div
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) onOpenChange(false)
      }}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onOpenChange(!open)}
        aria-label={`${name} 계정 메뉴`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="relative inline-flex w-8 h-8 items-center justify-center rounded-lg text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-50 before:absolute before:-inset-1 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500"
      >
        <MoreVertical size={16} aria-hidden="true" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => onOpenChange(false)} />
          <div
            role="menu"
            className="absolute right-0 top-full mt-1 z-20 min-w-[136px] bg-white dark:bg-zinc-800 ring-1 ring-gray-200 dark:ring-zinc-700 rounded-lg shadow-lg animate-pop-in py-1 flex flex-col"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenChange(false)
                  item.onClick()
                }}
                className={`min-h-9 px-3 py-2 text-sm text-left hover:bg-gray-50 dark:hover:bg-zinc-700 ${
                  item.danger
                    ? 'text-red-700 dark:text-red-400 border-t border-gray-100 dark:border-zinc-700'
                    : 'text-gray-700 dark:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
