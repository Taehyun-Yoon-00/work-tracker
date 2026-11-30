'use client'

import { useCallback, useSyncExternalStore } from 'react'
import {
  THEME_STORAGE_KEY,
  applyTheme,
  readStoredTheme,
  resolveIsDark,
  storeTheme,
  systemPrefersDark,
} from '../lib/theme'

// 사이드바 · 메뉴 드로어에 토글이 하나씩 있어서(둘 다 항상 마운트됨), 한쪽을 바꾸면 다른 쪽도
// 같이 갱신되도록 구독자 목록을 모듈 안에 둔다.
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function subscribe(onChange: () => void) {
  listeners.add(onChange)

  // 사용자가 직접 고른 적이 없으면 OS 다크모드 설정이 바뀔 때 따라간다.
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  const onSystemChange = () => {
    if (readStoredTheme()) return
    applyTheme(systemPrefersDark())
    emit()
  }
  // 다른 탭에서 바꾼 선택도 반영한다.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_STORAGE_KEY && e.key !== null) return
    applyTheme(resolveIsDark())
    emit()
  }
  mq.addEventListener('change', onSystemChange)
  window.addEventListener('storage', onStorage)

  return () => {
    listeners.delete(onChange)
    mq.removeEventListener('change', onSystemChange)
    window.removeEventListener('storage', onStorage)
  }
}

// 진실의 원천은 <html>의 'dark' 클래스다. (layout.tsx의 인라인 스크립트가 첫 페인트 전에 정한다.)
const getSnapshot = () => document.documentElement.classList.contains('dark')
// 서버에서는 알 수 없으므로 라이트로 두고, 클라이언트에서 하이드레이션 직후 실제 값으로 바뀐다.
const getServerSnapshot = () => false

export function useTheme() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const setDark = useCallback((dark: boolean) => {
    storeTheme(dark ? 'dark' : 'light')
    applyTheme(dark)
    emit()
  }, [])

  const toggle = useCallback(() => {
    setDark(!document.documentElement.classList.contains('dark'))
  }, [setDark])

  return { isDark, setDark, toggle }
}
