'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export type ToastTone = 'success' | 'error' | 'info'

interface ToastProps {
  /** 보여 줄 문구. 없으면(null) 아무것도 그리지 않는다. */
  message: ReactNode | null
  tone?: ToastTone
  /** 되돌리기처럼 바로 할 수 있는 행동 하나 */
  action?: { label: string; onClick: () => void }
  onClose: () => void
  /** 자동으로 닫히는 시간(ms). 행동이 있으면 읽고 누를 시간을 더 준다. */
  duration?: number
}

const TONE_ICON_CLASS: Record<ToastTone, string> = {
  success: 'bg-green-500',
  error: 'bg-red-500',
  info: 'bg-brand-400',
}

/**
 * 화면 아래에 잠깐 뜨는 결과 알림 (근무기록 화면의 토스트와 같은 모양).
 * 조작한 위치와 상관없이 늘 같은 자리에 떠서, 긴 화면 아래쪽에서 한 일의 결과를 화면 맨 위 배너로
 * 알리던 문제(결과가 화면 밖에 있음)를 없앤다. 실패는 alert, 나머지는 status로 화면 낭독기에도 읽힌다.
 */
export default function Toast({ message, tone = 'info', action, onClose, duration }: ToastProps) {
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  const ms = duration ?? (action ? 8000 : tone === 'error' ? 6000 : 3000)
  useEffect(() => {
    if (message == null) return
    const t = setTimeout(() => onCloseRef.current(), ms)
    return () => clearTimeout(t)
  }, [message, ms])

  if (message == null) return null
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="pointer-events-none fixed inset-x-0 bottom-24 md:bottom-6 z-[60] flex justify-center px-2"
    >
      <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-gray-900 px-4 py-3 text-sm text-white shadow-lg animate-pop-in dark:bg-zinc-700">
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${TONE_ICON_CLASS[tone]}`} />
        <span className="min-w-0 break-keep">{message}</span>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="shrink-0 font-semibold text-brand-200 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {action.label}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="알림 닫기"
          className="relative shrink-0 rounded text-gray-300 hover:text-white before:absolute before:-inset-2.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
