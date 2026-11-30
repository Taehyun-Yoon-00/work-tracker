// 라이트/다크 테마 공용 로직.
// - 선택값은 localStorage('theme')에 'light' | 'dark'로 저장한다. 저장된 값이 없으면 OS 설정을 따른다.
// - 실제 적용은 <html>에 'dark' 클래스를 붙이고 떼는 것으로 한다. (globals.css의 @custom-variant dark와 연동)
// - 첫 페인트 전에 같은 판정을 하려고 layout.tsx <head>에 THEME_INIT_SCRIPT를 인라인으로 넣는다.
//   (React가 뜬 뒤에 클래스를 붙이면 새로고침할 때 화면이 번쩍인다.)

export const THEME_STORAGE_KEY = 'theme'

// 상단바(TopNav)/PWA 상태줄 색. 라이트는 bg-white, 다크는 bg-zinc-800과 맞춘다.
const LIGHT_THEME_COLOR = '#ffffff'
const DARK_THEME_COLOR = '#27272a'

export type Theme = 'light' | 'dark'

export function readStoredTheme(): Theme | null {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

export function storeTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // 사생활 보호 모드 등에서 저장이 막혀도 이번 방문 동안은 그대로 적용된다.
  }
}

export function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

/** 저장된 선택이 있으면 그것, 없으면 OS 설정 기준으로 다크 여부를 정한다. */
export function resolveIsDark(): boolean {
  const stored = readStoredTheme()
  return stored ? stored === 'dark' : systemPrefersDark()
}

export function applyTheme(isDark: boolean) {
  document.documentElement.classList.toggle('dark', isDark)
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR)
}

// layout.tsx <head>에 그대로 들어가는 스크립트. 위 resolveIsDark + applyTheme과 같은 동작이어야 한다.
export const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('${THEME_STORAGE_KEY}');var d=s==='dark'||(s!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d?'${DARK_THEME_COLOR}':'${LIGHT_THEME_COLOR}')}catch(e){}})()`
