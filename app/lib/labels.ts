import type { ApprovalStatus, ApprovalType, Profile, VacationType } from './types'

// 화면과 메일/푸시에서 함께 쓰는 표시 문구.
// 같은 값을 여러 곳에 하드코딩하면 문구가 갈리므로 여기만 고친다.

export const APPROVAL_TYPE_LABEL: Record<ApprovalType, string> = {
  vacation: '휴가',
  remote: '원격근무',
  holiday: '휴일근무',
}

export const VACATION_TYPE_LABEL: Record<VacationType, string> = {
  annual: '연차',
  morning: '오전반차',
  afternoon: '오후반차',
  special: '특휴/대휴',
}

export const APPROVAL_STATUS_LABEL: Record<ApprovalStatus, string> = {
  pending: '승인 대기중',
  approved: '승인',
  rejected: '반려',
  cancelled: '취소됨',
}

// 배지는 연한 배경 위에 진한 글자다. 다크모드 값을 함께 두지 않으면
// 어두운 화면에서 연한 배지만 그대로 떠 있는다.
const APPROVAL_TYPE_STYLE: Record<ApprovalType, string> = {
  vacation: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300',
  remote: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  holiday: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
}

const APPROVAL_STATUS_STYLE: Record<ApprovalStatus, string> = {
  pending: 'text-yellow-700 bg-yellow-50 dark:text-yellow-300 dark:bg-yellow-950/50',
  approved: 'text-green-700 bg-green-50 dark:text-green-300 dark:bg-green-950/50',
  rejected: 'text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-950/50',
  cancelled: 'text-gray-600 bg-gray-100 dark:text-zinc-300 dark:bg-zinc-700',
}

const UNKNOWN_BADGE_STYLE = 'bg-gray-100 text-gray-600 dark:bg-zinc-700 dark:text-zinc-300'

/** 결재 종류 배지 (문구 + Tailwind 클래스). 모르는 값이면 원문을 회색으로 보여준다. */
export function approvalTypeBadge(type: string): { text: string; style: string } {
  const known = type as ApprovalType
  return APPROVAL_TYPE_LABEL[known]
    ? { text: APPROVAL_TYPE_LABEL[known], style: APPROVAL_TYPE_STYLE[known] }
    : { text: type, style: UNKNOWN_BADGE_STYLE }
}

/** 결재 상태 배지 (문구 + Tailwind 클래스) */
export function approvalStatusBadge(status: string): { text: string; color: string } {
  const known = status as ApprovalStatus
  return APPROVAL_STATUS_LABEL[known]
    ? { text: APPROVAL_STATUS_LABEL[known], color: APPROVAL_STATUS_STYLE[known] }
    : { text: status, color: '' }
}

/** 휴가 종류 문구. 모르는 값이면 원문 그대로. */
export function vacationTypeLabel(type: string): string {
  return VACATION_TYPE_LABEL[type as VacationType] ?? type
}

/** 결재 종류 문구. 모르는 값이면 원문 그대로. */
export function approvalTypeLabel(type: string): string {
  return APPROVAL_TYPE_LABEL[type as ApprovalType] ?? type
}

/**
 * 사용자 표시 이름: 이름 → 이메일 아이디 → fallback 순.
 * 화면 맥락에 따라 fallback이 달라서 인자로 받는다 ('알 수 없음' / '팀원' 등).
 */
export function displayName(
  profile: Partial<Pick<Profile, 'name' | 'email'>> | null | undefined,
  fallback = '알 수 없음'
): string {
  return profile?.name || profile?.email?.split('@')[0] || fallback
}

/**
 * 출력 파일명에 들어갈 이름: 이니셜 → 한글 이름 → 이메일 아이디 → fallback 순.
 * 파일명에 쓸 수 없는 문자(공백, \\ / : * ? " < > |)는 제거한다.
 */
export function reportFileNameLabel(
  profile: Partial<Pick<Profile, 'name' | 'email' | 'name_initial'>> | null | undefined,
  fallback = '이름미설정'
): string {
  const raw = profile?.name_initial?.trim() || displayName(profile, fallback)
  return raw.replace(/[\s\\/:*?"<>|]+/g, '') || fallback
}

/**
 * 출력 파일 내부 이름란에 들어갈 이름: 한자 → 한글 이름 → 이메일 아이디 → fallback 순.
 * 한자를 아직 입력하지 않은 사용자는 한글 이름으로 대신 채워진다.
 */
export function reportInsideName(
  profile: Partial<Pick<Profile, 'name' | 'email' | 'name_hanja'>> | null | undefined,
  fallback = '이름 미설정'
): string {
  return profile?.name_hanja?.trim() || displayName(profile, fallback)
}

/** 근무 구분 표시 문구. DB 값은 '청구안건'(붙여 씀)이고 화면에서는 띄어 쓴다. 화면은 모두 이 함수를 거친다. */
export function categoryLabel(category: string) {
  return category === '청구안건' ? '청구 안건' : category
}
