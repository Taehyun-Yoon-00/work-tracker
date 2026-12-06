import dayjs from 'dayjs'
import 'dayjs/locale/ko'
import type { BadgeTone } from '../components/ui/Badge'

// 결재 카드·상세 창·요청 창이 같은 이름과 색을 쓰도록 한곳에 모은다(예전에는 세 파일에 복사돼 색이 어긋났다).

/** 승인 상태 — 공통 tone(pending/success/danger/neutral)을 그대로 쓴다 */
export function approvalStatusLabel(status: string): { text: string; tone: BadgeTone } {
  if (status === 'pending') return { text: '대기 중', tone: 'pending' }
  if (status === 'approved') return { text: '승인', tone: 'success' }
  if (status === 'rejected') return { text: '반려', tone: 'danger' }
  if (status === 'cancelled') return { text: '취소됨', tone: 'neutral' }
  return { text: status, tone: 'neutral' }
}

/**
 * 신청 유형 — 실제로 서로 다른 종류를 구분해야 해서 공통 tone 밖의 예외 색을 쓴다
 * (휴가=orange, 원격=blue, 휴일=red. 휴일근무 색은 docs/pending-decisions.md 3번에서 결정 대기).
 */
export function approvalTypeLabel(type: string): { text: string; colorClassName: string } {
  if (type === 'vacation')
    return { text: '휴가', colorClassName: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300' }
  if (type === 'remote')
    return { text: '원격근무', colorClassName: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300' }
  if (type === 'holiday')
    return { text: '휴일근무', colorClassName: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300' }
  return { text: type, colorClassName: 'bg-gray-100 text-gray-600 dark:bg-zinc-700 dark:text-zinc-300' }
}

/** 날짜 표기 — 근무기록과 같은 "12월 4일 (금)". 여러 날이면 "12월 4일 (금) 외 2일" */
export function approvalDatesLabel(dates: string[] | null | undefined, fallback?: string): string {
  const list = dates && dates.length > 0 ? dates : fallback ? [fallback] : []
  if (list.length === 0) return ''
  const first = dayjs(list[0]).locale('ko').format('M월 D일 (ddd)')
  return list.length > 1 ? `${first} 외 ${list.length - 1}일` : first
}
