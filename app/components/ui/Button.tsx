import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Loader2 } from 'lucide-react'

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'success'
  | 'warning'
  | 'pending'
  | 'ghost'
  | 'tint'
  | 'danger-tint'
type ButtonSize = 'sm' | 'md'

// Untitled UI 버튼 크기. sm(36px)은 필터·인라인 액션, md(40px)는 폼 제출처럼 화면의 주된 액션.
const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 py-2 text-sm',
  md: 'min-h-10 px-3.5 py-2.5 text-sm',
}

// Untitled UI의 skeuomorphic 버튼: 안쪽 1px 선 + 아래쪽 안쪽 그림자(shadow-xs-skeuomorphic)에
// 위쪽으로 갈수록 보이는 흰 테두리(before + mask)를 겹쳐 손잡이 질감을 낸다.
const SOLID =
  'shadow-xs-skeuomorphic ring-1 ring-transparent ring-inset before:pointer-events-none before:absolute before:inset-px before:rounded-[7px] before:border before:border-white/12 before:mask-b-from-0%'

// 색은 Badge.tsx와 같은 상태 톤 체계를 따른다 — 버튼과 뱃지가 같은 상태를 가리킬 때 다른 색을
// 쓰지 않도록. success/warning/pending은 결재 승인·반려·취소 같은 상태 전환 액션에서만 쓴다.
const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: `bg-brand-600 text-white hover:bg-brand-700 ${SOLID}`,
  secondary:
    'bg-white text-gray-700 shadow-xs-skeuomorphic ring-1 ring-gray-300 ring-inset hover:bg-gray-50 hover:text-gray-800 ' +
    'dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200',
  danger: `bg-red-600 text-white hover:bg-red-700 ${SOLID}`,
  success: `bg-green-700 text-white hover:bg-green-800 ${SOLID}`,
  warning: `bg-orange-700 text-white hover:bg-orange-800 ${SOLID}`,
  pending: `bg-yellow-700 text-white hover:bg-yellow-800 ${SOLID}`,
  /** Untitled UI tertiary: 바탕 없이 글자만, hover 때 옅은 바탕. */
  ghost: 'text-gray-600 hover:bg-gray-50 hover:text-gray-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-300',
  /** "+ 항목 생성"처럼 눈에 띄되 주인공은 아닌 2순위 행동 (Untitled UI secondary-color). */
  tint:
    'bg-brand-50 text-brand-700 shadow-xs ring-1 ring-brand-300 ring-inset hover:bg-brand-100 hover:text-brand-800 ' +
    'dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-700 dark:hover:bg-brand-500/20',
  /** 삭제처럼 위험하지만 화면의 주된 액션은 아닌 보조 버튼 (Untitled UI secondary-destructive). */
  'danger-tint':
    'bg-white text-red-700 shadow-xs-skeuomorphic ring-1 ring-red-300 ring-inset hover:bg-red-50 hover:text-red-800 ' +
    'dark:bg-zinc-900 dark:text-red-300 dark:ring-red-800 dark:hover:bg-red-500/10',
}

/**
 * 아이콘만 있는 보조 버튼(이전/다음 달·주 화살표 등). Untitled UI tertiary 아이콘 버튼: 36px, 8px 모서리,
 * 바탕 없이 회색 아이콘, hover 때 옅은 바탕. 화면마다 rounded·hover를 다시 조합하지 않는다.
 */
/**
 * 레이블 줄에 붙는 24px 미니 버튼(빠른 입력, 익일 토글). 공통 버튼(36·40px)의 질감 그림자 없이 얇은 테두리만 쓴다.
 * 보이는 크기는 작게 두고, 누르는 영역은 호출부에서 before: 로 넓힌다(위치마다 넓힐 방향이 달라서).
 * 켜짐/꺼짐이 있는 토글이면 MINI_BUTTON_ON / MINI_BUTTON_OFF를 붙인다.
 */
export const MINI_BUTTON_CLASS =
  "relative inline-flex h-6 shrink-0 items-center gap-0.5 rounded-md px-2 text-xs font-semibold ring-1 ring-inset before:absolute before:content-[''] " +
  'transition duration-100 ease-linear active:scale-[0.97] ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500'
export const MINI_BUTTON_OFF =
  'bg-white text-gray-700 ring-gray-300 hover:bg-gray-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800'
export const MINI_BUTTON_ON =
  'bg-brand-50 text-brand-700 ring-brand-300 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/50'

export const ICON_BUTTON_CLASS =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-500 transition duration-100 ease-linear ' +
  'hover:bg-gray-50 hover:text-gray-700 disabled:opacity-50 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ' +
  'dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  /** true면 버튼을 잠그고 도는 아이콘과 함께 라벨을 "처리 중..."으로 바꾼다. */
  loading?: boolean
}

/** 페이지 곳곳의 버튼 padding·색상 조합을 대신하는 공용 버튼.
 *  ConfirmDialog처럼 포커스를 직접 옮겨야 하는 곳이 있어 ref를 그대로 전달한다. */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    loading = false,
    disabled,
    className = '',
    children,
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`relative inline-flex items-center justify-center gap-1 rounded-lg font-semibold transition duration-100 ease-linear disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
        VARIANT_CLASS[variant]
      } ${SIZE_CLASS[size]} ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
      {...rest}
    >
      {loading ? (
        <>
          <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
          처리 중...
        </>
      ) : (
        children
      )}
    </button>
  )
})

export default Button
