'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'

// 라이트/다크 전환 스위치. 꺼짐(회색, 노브 왼쪽) = 라이트, 켜짐(파랑, 노브 오른쪽) = 다크.
// 사이드바(PC)와 메뉴 드로어(모바일) 하단 프로필 줄에서 함께 쓴다.
export default function ThemeToggle() {
  const { isDark, toggle } = useTheme()

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="다크 모드"
      title={isDark ? '다크 모드 끄기' : '다크 모드 켜기'}
      onClick={toggle}
      // 보이는 스위치는 작게 두고, 누르는 영역만 after로 위아래·좌우로 넓힌다 (약 60×44px)
      // 트랙 36×20, 손잡이 16px — Untitled UI 토글 sm 크기. 색은 100ms, 손잡이 이동은 150ms.
      className={`relative shrink-0 w-9 h-5 p-0.5 rounded-full ring-[0.5px] ring-inset after:absolute after:-inset-x-3 after:-inset-y-3 after:content-[''] transition-colors duration-100 ease-linear focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-300 ${
        isDark ? 'bg-blue-600 ring-blue-700' : 'bg-gray-300 ring-gray-400/40 hover:bg-gray-400/70'
      }`}
    >
      <span
        className={`flex size-4 items-center justify-center rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_-1px_rgba(0,0,0,0.1)] transition-transform duration-150 ease-in-out motion-reduce:transition-none ${
          isDark ? 'translate-x-4' : 'translate-x-0'
        }`}
      >
        {isDark ? (
          <Moon size={10} strokeWidth={2} className="text-blue-600 dark:text-blue-400" />
        ) : (
          <Sun size={10} strokeWidth={2} className="text-amber-500" />
        )}
      </span>
    </button>
  )
}
