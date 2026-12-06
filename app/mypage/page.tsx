'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from 'next/navigation'
import dayjs from 'dayjs'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import SectionHeader from '../components/ui/SectionHeader'
import Button from '../components/ui/Button'
import Toast, { type ToastTone } from '../components/ui/Toast'
import LoadError from '../components/ui/LoadError'
import SkeletonRows from '../components/ui/SkeletonRows'
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../components/ui/field'
import { PANEL_CLASS } from '../components/ui/Card'

// 직급 선택지. 'custom'을 고르면 직접 입력 칸이 나타나고, 입력한 값이 그대로 position에 저장된다.
const POSITION_PRESETS = ['사원', '선임', '책임', '수석'] as const
const POSITION_CUSTOM = '__custom__'

export default function MyPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [name, setName] = useState('') // 한글 (앱 화면에 표시되는 이름)
  const [nameHanja, setNameHanja] = useState('') // 한자 (출력 파일 내부 이름란)
  const [nameInitial, setNameInitial] = useState('') // 이니셜 (출력 파일명)
  // 직급 select 값: '' (미선택) | 프리셋 | POSITION_CUSTOM. 직접 입력 값은 customPosition에 둔다.
  const [positionChoice, setPositionChoice] = useState('')
  const [customPosition, setCustomPosition] = useState('')
  // 입력칸 값은 문자열로 둔다(칸을 비우면 숫자 변환이 NaN이 되어 "NaN일"이 보였다). 저장할 때 검사한다.
  const [totalVacationInput, setTotalVacationInput] = useState('0')
  // 요약에는 저장된 값만 쓴다(입력 중인 값이 저장된 값처럼 보이지 않게)
  const [savedTotalVacation, setSavedTotalVacation] = useState(0)
  const [usedVacation, setUsedVacation] = useState<number>(0)
  const [loading, setLoading] = useState(false)
  // 조회 상태. 불러오기 전에 저장하면 빈 값(총 휴가 0)으로 덮어쓸 수 있어, 다 불러오기 전에는 저장을 막는다.
  const [profileStatus, setProfileStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [vacationStatus, setVacationStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  // 칸별 오류(칸 아래에 빨갛게)와 결과 알림(토스트). 예전에는 성공·오류가 같은 보라 문장 하나였다.
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; position?: string; vacation?: string }>({})
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null)
  const notify = (text: string, tone: ToastTone = 'success') => setToast({ text, tone })
  // 이름이 비어 있는 첫 방문 — 이름 입력 안내를 보여주고, 저장하면 홈으로 보낸다.
  const [needsName, setNeedsName] = useState(false)
  const [isMaster, setIsMaster] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteMessage, setDeleteMessage] = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [showDeleteSection, setShowDeleteSection] = useState(false)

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
      fetchProfile(user.id)
      fetchUsedVacation(user.id)
    }
    getUser()
  }, [])

  const fetchProfile = async (userId: string) => {
    setProfileStatus('loading')
    const { data, error } = await supabase
      .from('profiles')
      .select('name, name_hanja, name_initial, position, total_vacation, is_master')
      .eq('id', userId)
      .single()
    if (error) {
      console.error('프로필 조회 실패', error)
      setProfileStatus('error')
      return
    }
    if (data) {
      setName(data.name || '')
      setNameHanja(data.name_hanja || '')
      setNameInitial(data.name_initial || '')
      // 저장된 직급이 프리셋이면 그대로 선택하고, 그 밖의 값이면 '직접 입력'으로 열어 값을 채운다.
      const savedPosition = (data.position || '').trim()
      if (!savedPosition) {
        setPositionChoice('')
      } else if ((POSITION_PRESETS as readonly string[]).includes(savedPosition)) {
        setPositionChoice(savedPosition)
      } else {
        setPositionChoice(POSITION_CUSTOM)
        setCustomPosition(savedPosition)
      }
      setTotalVacationInput(String(data.total_vacation || 0))
      setSavedTotalVacation(data.total_vacation || 0)
      if (data.is_master) setIsMaster(true)
      // 마스터(시스템 관리자)는 조직 구성원이 아니라서 이름을 강제하지 않는다.
      setNeedsName(!data.is_master && !data.name?.trim())
    }
    setProfileStatus('ready')
  }

  const fetchUsedVacation = async (userId: string) => {
    const now = dayjs()
    const fiscalYearStart = now.month() >= 3 ? now.year() : now.year() - 1
    const startDate = `${fiscalYearStart}-04-01`
    const endDate = `${fiscalYearStart + 1}-03-31`

    setVacationStatus('loading')
    const { data, error } = await supabase
      .from('vacations')
      .select('type')
      .eq('user_id', userId)
      .gte('date', startDate)
      .lte('date', endDate)
    if (error) {
      console.error('사용 휴가 조회 실패', error)
      setVacationStatus('error')
      return
    }
    setVacationStatus('ready')

    if (data) {
      const used = data.reduce((acc, v) => {
        if (v.type === 'annual') return acc + 1
        if (v.type === 'morning' || v.type === 'afternoon') return acc + 0.5
        if (v.type === 'special') return acc + 0
        return acc
      }, 0)
      setUsedVacation(used)
    }
  }

  const handleSave = async () => {
    // 이름(한글)은 필수다. 나머지 항목은 비워 둬도 저장된다.
    if (profileStatus !== 'ready') return
    const trimmedName = name.trim()
    const position = positionChoice === POSITION_CUSTOM ? customPosition.trim() : positionChoice
    // 총 휴가는 0 이상, 0.5일 단위만 받는다
    const vacationNum = Number(totalVacationInput)
    const errors: typeof fieldErrors = {}
    if (!trimmedName) errors.name = '이름을 입력해 주세요.'
    if (positionChoice === POSITION_CUSTOM && !position) errors.position = '직급을 입력해 주세요.'
    if (totalVacationInput.trim() === '' || !Number.isFinite(vacationNum) || vacationNum < 0 || (vacationNum * 2) % 1 !== 0)
      errors.vacation = '0 이상, 0.5일 단위로 입력해 주세요.'
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      // 첫 오류 칸으로 포커스를 옮긴다
      const firstId = errors.name ? 'mypage-name' : errors.position ? 'mypage-position-custom' : 'mypage-total-vacation'
      document.getElementById(firstId)?.focus()
      return
    }

    setLoading(true)
    const { error } = await supabase
      .from('profiles')
      .update({
        name: trimmedName,
        name_hanja: nameHanja.trim() || null,
        name_initial: nameInitial.trim() || null,
        position: position || null,
        total_vacation: vacationNum,
      })
      .eq('id', user.id)

    if (error) {
      console.error('프로필 저장 실패', error)
      notify('저장하지 못했어요. 잠시 후 다시 시도해 주세요.', 'error')
      setLoading(false)
      return
    }
    setSavedTotalVacation(vacationNum)

    setName(trimmedName)
    if (needsName) {
      // 첫 이름 저장 — 이제부터 미지정 인원이므로 권한자들에게 소속 배정 알림을 보낸다.
      // 페이지를 떠나도 요청이 끊기지 않도록 keepalive로 보낸다.
      fetch('/api/notify-unassigned', { method: 'POST', keepalive: true }).catch(() => {})
      setNeedsName(false)
      router.push('/')
      return
    }
    notify('저장했어요.')
    setLoading(false)
  }

  const handlePasswordChange = async () => {
    if (!newPassword || newPassword.length < 6) {
      setPasswordError('비밀번호는 6자리 이상이어야 해요.')
      return
    }
    // 오타로 모르는 비밀번호가 되지 않게 한 번 더 받는다
    if (newPassword !== newPasswordConfirm) {
      setPasswordError('두 비밀번호가 서로 달라요.')
      return
    }
    setPasswordError('')
    setPasswordLoading(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      console.error('비밀번호 변경 실패', error)
      setPasswordError(
        /same|different/i.test(error.message)
          ? '지금 비밀번호와 다른 비밀번호를 입력해 주세요.'
          : '비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    } else {
      notify('비밀번호를 바꿨어요.')
      setNewPassword('')
      setNewPasswordConfirm('')
    }
    setPasswordLoading(false)
  }

  const handleDeleteAccount = async () => {
    if (!user) return
    if (deleteConfirm !== user.email) {
      setDeleteMessage('이메일 주소가 일치하지 않아요.')
      return
    }

    setDeleteMessage('')
    setDeleteLoading(true)

    // 응답이 JSON이 아니거나 네트워크가 끊겨도 "처리 중"에 멈추지 않게 한다
    try {
      const res = await fetch('/api/admin/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        console.error('회원 탈퇴 실패', data)
        setDeleteMessage('탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요.')
        return
      }
      await supabase.auth.signOut()
      router.push('/login')
    } catch (e) {
      console.error('회원 탈퇴 실패', e)
      setDeleteMessage('탈퇴하지 못했어요. 인터넷 연결을 확인해 주세요.')
    } finally {
      setDeleteLoading(false)
    }
  }

  const remaining = savedTotalVacation - usedVacation
  // 집계 기간(회계연도 4월 1일 ~ 다음 해 3월 31일)을 제목에 밝힌다("올해"는 1~12월로 읽혔다)
  const fyStart = dayjs().month() >= 3 ? dayjs().year() : dayjs().year() - 1
  const ready = profileStatus === 'ready'

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900 p-2 sm:p-4 pb-28">
      <div className="max-w-2xl mx-auto">
        {/* 헤더 */}
        {/* 회원 관리는 사이드바 메뉴에 있어 여기서는 빼고(빨간 글자라 위험 동작처럼 보였다) 제목만 둔다 */}
        <div className="flex justify-between items-center mb-3 sm:mb-6">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight dark:text-white">마이페이지</h1>
          {isMaster && (
            <Button size="sm" variant="secondary" onClick={() => router.push('/admin')}>
              회원 관리
            </Button>
          )}
        </div>

        {profileStatus === 'error' && (
          <LoadError className="mb-4" message="내 정보를 불러오지 못했어요." onRetry={() => user && fetchProfile(user.id)} />
        )}

        {/* 계정 — 기본 정보와 비밀번호를 하나의 Settings 패널 안에서 구분선으로 나눈다.
           (개별 항목마다 흰 카드를 새로 만들지 않고, 같은 성격의 설정을 한 패널에 묶는다) */}
        <div className={`${PANEL_CLASS} p-4 mb-4 divide-y divide-gray-100 dark:divide-zinc-700`}>
          <form
            className="pb-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              handleSave()
            }}
          >
            <SectionHeader className="mb-3">계정</SectionHeader>
            {profileStatus === 'loading' && <SkeletonRows rows={4} label="내 정보" />}

            {needsName && (
              <div className="mb-4 rounded-lg bg-brand-50 dark:bg-brand-500/10 px-3 py-2.5 text-sm text-brand-600 dark:text-brand-300">
                처음 오셨네요! 이름을 먼저 입력하고 저장해주세요. 다른 항목은 나중에 입력해도 괜찮아요.
              </div>
            )}

            <div className={ready ? '' : 'hidden'}>
            <div className="mb-4">
              <p className={FIELD_LABEL_CLASS}>이메일</p>
              <p className="text-sm mt-1 text-gray-900 dark:text-zinc-200">{user?.email}</p>
            </div>

            {/* 이름 세 칸은 한 묶음으로 읽히게 fieldset으로 묶는다 */}
            <fieldset className="mb-4">
              <legend className={FIELD_LABEL_CLASS}>이름</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1">
                <label className="min-w-0 block">
                  <span className="text-xs text-gray-600 dark:text-zinc-400">한글 (필수)</span>
                  <input
                    id="mypage-name"
                    type="text"
                    autoComplete="name"
                    aria-invalid={fieldErrors.name ? true : undefined}
                    aria-describedby={fieldErrors.name ? 'mypage-name-error' : undefined}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="홍길동"
                    className={`w-full min-w-0 mt-0.5 ${FIELD_CLASS}`}
                  />
                </label>
                <label className="min-w-0 block">
                  <span className="text-xs text-gray-600 dark:text-zinc-400">한자</span>
                  <input
                    type="text"
                    value={nameHanja}
                    onChange={(e) => setNameHanja(e.target.value)}
                    placeholder="洪吉童"
                    className={`w-full min-w-0 mt-0.5 ${FIELD_CLASS}`}
                  />
                </label>
                <label className="min-w-0 block">
                  <span className="text-xs text-gray-600 dark:text-zinc-400">이니셜</span>
                  <input
                    type="text"
                    value={nameInitial}
                    onChange={(e) => setNameInitial(e.target.value)}
                    placeholder="HGD"
                    className={`w-full min-w-0 mt-0.5 ${FIELD_CLASS}`}
                  />
                </label>
              </div>
              {fieldErrors.name && (
                <p id="mypage-name-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {fieldErrors.name}
                </p>
              )}
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">
                앱에는 한글, 출력 파일명에는 이니셜, 파일 안 이름란에는 한자가 쓰여요
              </p>
            </fieldset>

            <div className="mb-4">
              <label htmlFor="mypage-position" className={FIELD_LABEL_CLASS}>
                직급
              </label>
              <select
                id="mypage-position"
                value={positionChoice}
                onChange={(e) => setPositionChoice(e.target.value)}
                className={`w-full mt-1 ${FIELD_CLASS}`}
              >
                <option value="">선택 안 함</option>
                {POSITION_PRESETS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
                <option value={POSITION_CUSTOM}>직접 입력</option>
              </select>
              {positionChoice === POSITION_CUSTOM && (
                <input
                  id="mypage-position-custom"
                  type="text"
                  value={customPosition}
                  onChange={(e) => setCustomPosition(e.target.value)}
                  placeholder="직급을 입력해 주세요"
                  aria-label="직급 직접 입력"
                  aria-invalid={fieldErrors.position ? true : undefined}
                  aria-describedby={fieldErrors.position ? 'mypage-position-error' : undefined}
                  className={`w-full mt-2 ${FIELD_CLASS}`}
                />
              )}
              {fieldErrors.position && (
                <p id="mypage-position-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {fieldErrors.position}
                </p>
              )}
            </div>

            <div className="mb-4">
              <label htmlFor="mypage-total-vacation" className={FIELD_LABEL_CLASS}>
                총 휴가 일수
              </label>
              <div className="flex items-center gap-2 mt-1">
                <input
                  id="mypage-total-vacation"
                  type="number"
                  inputMode="decimal"
                  value={totalVacationInput}
                  onChange={(e) => setTotalVacationInput(e.target.value)}
                  step="0.5"
                  min="0"
                  aria-invalid={fieldErrors.vacation ? true : undefined}
                  aria-describedby={fieldErrors.vacation ? 'mypage-vacation-error' : undefined}
                  className={`w-full ${FIELD_CLASS}`}
                />
                <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">일</span>
              </div>
              {fieldErrors.vacation && (
                <p id="mypage-vacation-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {fieldErrors.vacation}
                </p>
              )}
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">
                반차는 0.5일로 계산돼요
              </p>
            </div>

            <Button type="submit" disabled={loading || !ready} fullWidth>
              {loading ? '저장 중...' : '저장'}
            </Button>
            </div>
          </form>

          <form
            className="pt-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              handlePasswordChange()
            }}
          >
            <SectionHeader className="mb-3">비밀번호</SectionHeader>
            <div className="mb-3">
              <label htmlFor="mypage-new-password" className={FIELD_LABEL_CLASS}>
                새 비밀번호
              </label>
              <input
                id="mypage-new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="6자리 이상"
                aria-invalid={passwordError ? true : undefined}
                aria-describedby={passwordError ? 'mypage-password-error' : undefined}
                className={`w-full mt-1 ${FIELD_CLASS}`}
              />
            </div>
            <div className="mb-3">
              <label htmlFor="mypage-new-password-confirm" className={FIELD_LABEL_CLASS}>
                새 비밀번호 확인
              </label>
              <input
                id="mypage-new-password-confirm"
                type="password"
                autoComplete="new-password"
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                aria-invalid={passwordError ? true : undefined}
                aria-describedby={passwordError ? 'mypage-password-error' : undefined}
                className={`w-full mt-1 ${FIELD_CLASS}`}
              />
            </div>
            {passwordError && (
              <p id="mypage-password-error" role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">
                {passwordError}
              </p>
            )}
            <Button type="submit" variant="tint" disabled={passwordLoading} fullWidth>
              {passwordLoading ? '변경 중...' : '비밀번호 변경'}
            </Button>
          </form>
        </div>

        {/* 휴가 현황 — 설정이 아니라 데이터 요약이므로 별도 패널로 둔다 */}
        <div className={`${PANEL_CLASS} p-4 mb-4`}>
          <SectionHeader className="mb-3">
            휴가 현황 ({fyStart}.4.1 ~ {fyStart + 1}.3.31)
          </SectionHeader>
          {vacationStatus === 'error' && (
            <LoadError
              className="mb-3"
              message="사용한 휴가를 불러오지 못했어요."
              onRetry={() => user && fetchUsedVacation(user.id)}
            />
          )}
          <div className="grid grid-cols-3 divide-x divide-gray-100 dark:divide-zinc-700 mb-4">
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">총 휴가</p>
              <p className="text-lg font-semibold tabular-nums dark:text-white">{ready ? `${savedTotalVacation}일` : '–'}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">사용</p>
              <p className="text-lg font-semibold tabular-nums text-orange-700 dark:text-orange-400">
                {vacationStatus === 'ready' ? `${usedVacation}일` : '–'}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">잔여</p>
              <p
                className={`text-lg font-semibold tabular-nums ${remaining < 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'}`}
              >
                {ready && vacationStatus === 'ready' ? `${remaining}일` : '–'}
              </p>
            </div>
          </div>
          {/* 막대는 사용한 만큼 주황으로 채운다(잔여를 채우면 축 "0일~총 N일"과 반대로 읽혔다) */}
          <div
            className="w-full bg-gray-100 dark:bg-zinc-700 rounded-full h-2"
            role="img"
            aria-label={`총 ${savedTotalVacation}일 중 ${usedVacation}일 사용`}
          >
            <div
              className="bg-orange-400 h-2 rounded-full transition-all"
              style={{
                width:
                  savedTotalVacation > 0 ? `${Math.min(100, (usedVacation / savedTotalVacation) * 100)}%` : '0%',
              }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-500 dark:text-zinc-400 mt-1">
            <span>사용 {usedVacation}일</span>
            <span>총 {savedTotalVacation}일</span>
          </div>
          {remaining < 0 && (
            <p className="mt-2 text-sm text-red-600 dark:text-red-400">총 휴가보다 {-remaining}일 더 썼어요.</p>
          )}
        </div>

        {/* 계정 관리 (위험 구역) — 파괴적 동작이므로 border 색으로만 구분하고, 배경 전체를
           붉게 칠하지는 않는다 */}
        <div className={`bg-white dark:bg-zinc-800 rounded-xl shadow-xs ring-1 ring-red-200 dark:ring-red-900/60 p-4`}>
          <SectionHeader
            action={
              <Button
                size="sm"
                variant={showDeleteSection ? 'secondary' : 'danger-tint'}
                aria-expanded={showDeleteSection}
                aria-controls="mypage-delete-section"
                onClick={() => setShowDeleteSection(!showDeleteSection)}
              >
                {showDeleteSection ? '닫기' : '탈퇴 진행'}
              </Button>
            }
          >
            계정 관리
          </SectionHeader>

          {showDeleteSection && (
            <div id="mypage-delete-section" className="mt-4 pt-4 border-t border-red-100 dark:border-red-900/40">
              <p className="text-sm text-gray-500 dark:text-zinc-400 mb-3">
                탈퇴하면 모든 근무기록, 휴가, 팀 정보가 삭제되며 복구할 수 없어요.
                <br />
                확인을 위해 이메일 주소를 입력해주세요.
              </p>
              <input
                type="text"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder={user?.email}
                aria-label="탈퇴 확인용 이메일 주소"
                className={`w-full mb-3 ${FIELD_CLASS}`}
              />
              {deleteMessage && (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">
                  {deleteMessage}
                </p>
              )}
              <Button
                variant="danger"
                fullWidth
                onClick={() => setConfirmingDelete(true)}
                disabled={deleteConfirm !== user?.email}
                loading={deleteLoading}
              >
                탈퇴하기
              </Button>
            </div>
          )}
        </div>

        <ConfirmDialog
          open={confirmingDelete}
          tone="danger"
          busy={deleteLoading}
          title="정말로 탈퇴하시겠어요?"
          description="모든 근무기록, 휴가, 팀 정보가 삭제되며 복구할 수 없어요."
          confirmLabel="탈퇴"
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() => {
            setConfirmingDelete(false)
            handleDeleteAccount()
          }}
        />
      </div>
      <Toast message={toast?.text ?? null} tone={toast?.tone} onClose={() => setToast(null)} />
    </div>
  )
}
