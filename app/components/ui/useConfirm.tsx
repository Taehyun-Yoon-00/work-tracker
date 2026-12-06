'use client'

import { useCallback, useRef, useState, type ReactNode } from 'react'
import ConfirmDialog from './ConfirmDialog'

interface ConfirmOptions {
  title: string
  description?: ReactNode
  confirmLabel?: string
  tone?: 'danger' | 'normal'
}

/**
 * window.confirm 자리에 앱 확인창(ConfirmDialog)을 쓰기 위한 훅.
 * `if (!(await confirm({...}))) return` 처럼 기존 흐름을 그대로 둔 채 바꿀 수 있다.
 * 돌려준 dialog 요소를 컴포넌트 JSX 어딘가에 한 번 그려 둔다.
 */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolveRef = useRef<((ok: boolean) => void) | null>(null)

  const confirm = useCallback((opts: ConfirmOptions) => {
    setOptions(opts)
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve
    })
  }, [])

  const finish = (ok: boolean) => {
    resolveRef.current?.(ok)
    resolveRef.current = null
    setOptions(null)
  }

  const dialog = (
    <ConfirmDialog
      open={!!options}
      title={options?.title ?? ''}
      description={options?.description}
      confirmLabel={options?.confirmLabel}
      tone={options?.tone ?? 'normal'}
      onCancel={() => finish(false)}
      onConfirm={() => finish(true)}
    />
  )

  return { confirm, dialog }
}
