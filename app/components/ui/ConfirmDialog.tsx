'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import Button from './Button'

interface ConfirmDialogProps {
  open: boolean
  title: string
  /** 무엇이 일어나는지. 되돌릴 수 없으면 그 사실을 여기에 적는다. */
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** danger는 되돌릴 수 없는 동작에만 쓴다. */
  tone?: 'danger' | 'normal'
  /** 처리 중이면 버튼을 잠근다. */
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
  /**
   * 확인·취소 말고 하나 더 고를 수 있는 선택(예: "저장하지 않고 이동").
   * 있으면 버튼을 세로로 쌓는다: 확인(주) → 대안(위험 보조) → 취소.
   */
  alternative?: { label: string; onClick: () => void }
}

/**
 * 되돌리기 어려운 동작 앞에 세우는 확인 창.
 *
 * window.confirm은 브라우저 UI라 다크모드도 안 맞고 문구를 다듬을 수도 없다.
 * 기본 포커스는 "취소"에 둬서 엔터를 잘못 눌러도 실행되지 않게 한다.
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = '확인',
  cancelLabel = '취소',
  tone = 'normal',
  busy = false,
  onConfirm,
  onCancel,
  alternative,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  // 부모가 매 렌더 새 함수를 넘겨도 열릴 때 한 번만 포커스를 잡도록 최신 onCancel은 ref로 읽는다
  const onCancelRef = useRef(onCancel)
  useEffect(() => {
    onCancelRef.current = onCancel
  })

  useEffect(() => {
    if (!open) return
    // 닫히면 창을 열었던 요소로 포커스를 돌려준다
    const opener = document.activeElement as HTMLElement | null
    cancelRef.current?.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancelRef.current()
      // 모달이 열려 있는 동안 Tab이 뒤쪽 화면으로 빠져나가지 않게 창 안에서만 돈다
      if (e.key === 'Tab' && dialogRef.current) {
        const items = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled])')]
        if (items.length === 0) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        } else if (!dialogRef.current.contains(document.activeElement)) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (opener?.isConnected) opener.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/70 backdrop-blur-[6px] p-4"
      onClick={onCancel}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl animate-dialog-in dark:bg-zinc-800"
      >
        <h2 id="confirm-dialog-title" className="font-semibold dark:text-white">
          {title}
        </h2>
        {description && (
          <div className="mt-2 text-sm break-keep text-gray-600 dark:text-zinc-300">{description}</div>
        )}
        {alternative ? (
          // 선택지가 셋이면 가로로 두기엔 좁아 세로로 쌓는다. 기본 포커스는 여전히 "취소"
          <div className="mt-5 flex flex-col gap-2">
            <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy} fullWidth>
              {busy ? '처리 중...' : confirmLabel}
            </Button>
            <Button variant="danger-tint" onClick={alternative.onClick} disabled={busy} fullWidth>
              {alternative.label}
            </Button>
            <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy} fullWidth>
              {cancelLabel}
            </Button>
          </div>
        ) : (
          <div className="mt-5 flex gap-2">
            <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy} className="flex-1">
              {cancelLabel}
            </Button>
            <Button
              variant={tone === 'danger' ? 'danger' : 'primary'}
              onClick={onConfirm}
              disabled={busy}
              className="flex-1"
            >
              {busy ? '처리 중...' : confirmLabel}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
