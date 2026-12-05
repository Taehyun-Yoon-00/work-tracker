import { useEffect, useRef } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * 모달 창의 키보드·스크린리더 동작을 한곳에서 맞춘다.
 * - 열리면 창으로 포커스를 옮기고, 닫히면 창을 연 요소로 돌려준다.
 * - Esc로 닫고, Tab은 창 안에서만 돈다 (뒤쪽 화면으로 빠져나가지 않게).
 *
 * 돌려준 ref를 role="dialog" 요소에 붙이고, 그 요소에 tabIndex={-1}을 준다.
 */
export function useDialogA11y<T extends HTMLElement = HTMLDivElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null)
  // 부모가 매 렌더 새 함수를 넘겨도 열릴 때 한 번만 포커스를 잡도록 최신 onClose는 ref로 읽는다
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // 창 안 입력칸의 autoFocus가 이 훅보다 먼저 포커스를 가져가므로, 열릴 때의 activeElement는
  // 창을 연 요소가 아닐 수 있다. 최근 포커스 기록에서 이 창 밖의 요소를 찾아 연 요소로 삼는다.
  const recentFocusRef = useRef<HTMLElement[]>([])
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      recentFocusRef.current = [e.target as HTMLElement, ...recentFocusRef.current].slice(0, 3)
    }
    document.addEventListener('focusin', onFocusIn)
    return () => document.removeEventListener('focusin', onFocusIn)
  }, [])

  useEffect(() => {
    if (!open) return
    const dialog = ref.current
    const active = document.activeElement as HTMLElement | null
    const opener =
      active && active !== document.body && !dialog?.contains(active)
        ? active
        : (recentFocusRef.current.find((el) => !dialog?.contains(el)) ?? null)
    // autoFocus로 이미 창 안에 포커스가 있으면 그대로 두고, 아니면 창으로 옮긴다
    if (!dialog?.contains(active)) dialog?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      const dialog = ref.current
      if (!dialog) return
      if (e.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!dialog.contains(active)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && (active === first || active === dialog)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (opener?.isConnected) opener.focus()
    }
  }, [open])

  return ref
}
