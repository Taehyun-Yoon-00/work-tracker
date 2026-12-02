// 입력칸(input/select) 공통 모양. 테두리 색을 빠뜨리면 Tailwind v4는 글자색(거의 검정)으로
// 그려서 화면에서 가장 진한 선이 되므로, 테두리·포커스·비활성 상태를 여기 한 곳에서 정한다.
// 모바일은 16px(text-base)로 둬서 iOS가 입력할 때 화면을 확대하지 않게 한다.
export const FIELD_CLASS =
  'rounded-lg border border-gray-300 bg-white px-3 py-2 text-base sm:text-sm text-gray-900 ' +
  'focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ' +
  'disabled:bg-gray-50 disabled:text-gray-500 ' +
  'dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100 dark:focus:border-blue-400 dark:focus:ring-blue-400/25 ' +
  'dark:disabled:bg-zinc-900 dark:disabled:text-zinc-400'

/** 입력칸 위 레이블 */
export const FIELD_LABEL_CLASS = 'text-sm text-gray-600 dark:text-zinc-400'
