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
      className={`relative shrink-0 w-9 h-5 rounded-full border after:absolute after:-inset-x-3 after:-inset-y-3 after:content-[''] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-zinc-800 ${
        isDark ? 'bg-blue-500 border-blue-400' : 'bg-gray-400 border-gray-300'
      }`}
    >
      <span
        className={`absolute top-[1.3px] left-[1px] w-4 h-4 rounded-full bg-gray-50 shadow flex items-center justify-center transition-transform duration-200 ${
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
