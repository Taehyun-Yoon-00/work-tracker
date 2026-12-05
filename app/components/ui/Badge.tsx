import type { ReactNode } from 'react'

// 색상은 "상태/경고"에만 의미를 갖는다는 디자인 규칙에 맞춰 의미를 5가지로 제한한다.
// 새로운 색 조합(bg-purple-50 등)을 페이지마다 만들지 말고 이 중에서 고른다.
export type BadgeTone = 'neutral' | 'info' | 'pending' | 'success' | 'warning' | 'danger'

// Untitled UI pill-color 배지: 옅은 바탕 + 진한 글자 + 같은 계열의 안쪽 1px 테두리.
const TONE_CLASS: Record<BadgeTone, string> = {
  neutral: 'bg-gray-50 text-gray-700 ring-gray-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
  info: 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30',
  pending: 'bg-yellow-50 text-yellow-700 ring-yellow-200 dark:bg-yellow-500/10 dark:text-yellow-300 dark:ring-yellow-500/30',
  success: 'bg-green-50 text-green-700 ring-green-200 dark:bg-green-500/10 dark:text-green-300 dark:ring-green-500/30',
  warning: 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30',
  danger: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30',
}

interface BadgeProps {
  children: ReactNode
  /** 5가지 공통 의미 중 하나. neutral이 기본값. */
  tone?: BadgeTone
  /**
   * 신청 타입처럼 6가지 tone으로 담을 수 없는, 실제로 구분이 필요한 값에 한해 쓰는 예외 통로
   * (예: 원격근무 = indigo). tone과 동시에 넘기지 않는다.
   */
  colorClassName?: string
  className?: string
}

/** 상태/타입 등을 나타내는 작은 pill. 페이지마다 색상 클래스를 새로 조합하지 않고 이걸 쓴다. */
export default function Badge({ children, tone, colorClassName, className = '' }: BadgeProps) {
  const colorClasses = colorClassName ?? TONE_CLASS[tone ?? 'neutral']
  return (
    <span
      // colorClassName(예외 색)에는 테두리 색이 없으므로 글자색을 옅게 써서 테두리를 만든다
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${
        colorClassName ? 'ring-current/20' : ''
      } ${colorClasses} ${className}`.trim()}
    >
      {children}
    </span>
  )
}
