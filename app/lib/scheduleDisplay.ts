/**
 * 팀/부서 캘린더에서 휴가·원격근무를 막대로 표시할 때 쓰는 공용 색상·라벨.
 * "휴가면 휴가 종류에 맞는 색, 원격이면 인디고"라는 규칙을 한 곳에 모아둬서
 * team/[id]와 DepartmentAffiliationView가 항상 같은 색을 쓰도록 한다.
 */

export type VacationType = 'annual' | 'special' | 'morning' | 'afternoon' | string

export function vacationLabel(type: VacationType): string {
  switch (type) {
    case 'annual':
      return '연차'
    case 'special':
      return '특휴/대휴'
    case 'morning':
      return '오전반차'
    case 'afternoon':
      return '오후반차'
    default:
      return '휴가'
  }
}

// 막대는 상태색 tint(옅은 바탕 + 같은 계열 테두리 + 진한 글자)로 칠한다. 예전의 500단계 채움 + 흰 11px 글자는
// 대비가 2.1~3.7:1이라 읽기 어려웠고, DESIGN.md의 "상태는 tint로" 규칙과도 맞지 않았다.
const VACATION_BAR = 'bg-orange-50 text-orange-800 ring-1 ring-inset ring-orange-200 dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-500/40'
// 반차는 절반만 쉰다는 뜻으로 한 톤 다른 앰버 계열을 쓴다
const HALF_DAY_BAR = 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/40'

/** 캘린더 막대처럼 좁은 칸에 쓰는 짧은 이름 (반차 종류가 잘려 색으로만 구분되던 문제) */
export function vacationShortLabel(type: VacationType): string {
  switch (type) {
    case 'annual':
      return '연차'
    case 'special':
      return '특휴'
    case 'morning':
      return '오전'
    case 'afternoon':
      return '오후'
    default:
      return '휴가'
  }
}

/** 막대 색 클래스(바탕·글자·테두리). */
export function vacationColorClass(type: VacationType): string {
  switch (type) {
    case 'morning':
    case 'afternoon':
      return HALF_DAY_BAR
    default:
      return VACATION_BAR
  }
}

export const REMOTE_COLOR_CLASS = 'bg-blue-50 text-blue-800 ring-1 ring-inset ring-blue-200 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-500/40'
export const REMOTE_LABEL = '원격'
