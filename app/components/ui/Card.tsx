import type { ReactNode } from 'react'

// Untitled UI 카드: 흰 바탕 + 1px 테두리(ring) + 아주 옅은 그림자(shadow-xs). 정말 떠 있는 UI
// (드롭다운·팝오버)에만 elevated(shadow-lg)를 쓴다.
// 테두리는 바깥쪽 ring으로 그린다. 안쪽(ring-inset)이면 overflow-hidden 패널에서 목록 줄 바탕에 가려진다.

/**
 * 카드 겉모양(바탕·모서리·테두리·그림자). <Card>를 쓰기 어려운 곳(divide-y 목록 패널 등)은
 * 이 클래스에 안쪽 여백을 붙여 쓴다. 화면마다 bg-white rounded-lg border ... 를 다시 조합하지 않는다.
 */
export const PANEL_CLASS =
  'bg-white dark:bg-zinc-800 rounded-xl shadow-xs ring-1 ring-gray-200 dark:ring-zinc-700'

const SURFACE_CLASS = {
  flat: PANEL_CLASS,
  elevated: 'bg-white dark:bg-zinc-800 rounded-xl shadow-lg ring-1 ring-gray-200 dark:ring-zinc-700',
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
      className={`${SURFACE_CLASS[surface]} ${padding} ${className}`.trim()}
    >
      {children}
    </div>
  )
}
