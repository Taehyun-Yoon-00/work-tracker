'use client'

import { useRouter } from 'next/navigation'

/**
 * 화면 밖으로 나가는 앱 내 이동(사이드바·하단 탭·메뉴 서랍·알림)을 가로채는 가드.
 *
 * 저장하지 않은 입력이 있는 화면(근무기록)이 가드를 등록해 두면, 공통 내비게이션은 이동 전에
 * 가드를 먼저 부른다. 가드가 true를 돌려주면(확인창을 띄웠으면) 이동하지 않는다.
 * beforeunload는 새로고침·탭 닫기에만 뜨고 앱 안 이동(router.push)에는 뜨지 않아서 따로 둔다.
 * 한 번에 한 화면만 보이므로 전역 하나로 충분하다.
 */
type NavigationGuard = (href: string) => boolean

let currentGuard: NavigationGuard | null = null

export function setNavigationGuard(guard: NavigationGuard | null) {
  currentGuard = guard
}

/** router.push 대신 쓴다. 가드가 이동을 가로채면 아무것도 하지 않는다. */
export function useGuardedRouter() {
  const router = useRouter()
  return {
    push: (href: string) => {
      if (currentGuard?.(href)) return
      router.push(href)
    },
  }
}
