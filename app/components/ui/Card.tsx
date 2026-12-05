import type { ReactNode } from 'react'

// Untitled UI 카드: 흰 바탕 + 안쪽 1px 테두리 + 아주 옅은 그림자(shadow-xs). 정말 떠 있는 UI
// (드롭다운·팝오버)에만 elevated(shadow-lg)를 쓴다.
const SURFACE_CLASS = {
  flat: 'shadow-xs ring-1 ring-inset ring-gray-200 dark:ring-zinc-700',
  elevated: 'shadow-lg ring-1 ring-inset ring-gray-200 dark:ring-zinc-700',
} as const

interface CardProps {
  children: ReactNode
  /** 바깥 여백 등 호출부에서 덧붙일 클래스 */
  className?: string
  /** 안쪽 여백. Tailwind는 같은 속성이 겹치면 결과가 불확실해서 override 대신 값으로 받는다. */
  padding?: 'p-3' | 'p-4'
  /** 표면 단계. 일반 Panel은 flat(기본값), 드롭다운처럼 정말 떠 있는 경우에만 elevated를 쓴다. */
  surface?: keyof typeof SURFACE_CLASS
}

/** 페이지를 구성하는 Panel 한 장 (Untitled UI 카드) */
export default function Card({
  children,
  className = '',
  padding = 'p-4',
  surface = 'flat',
}: CardProps) {
  return (
    <div
      className={`bg-white dark:bg-zinc-800 rounded-xl ${SURFACE_CLASS[surface]} ${padding} ${className}`.trim()}
    >
      {children}
    </div>
  )
}
