// 입력칸(input/select/textarea) 공통 모양 — Untitled UI input.
// 흰 바탕 + 안쪽 1px 테두리(ring) + 아주 옅은 그림자. 포커스하면 테두리가 2px 브랜드색으로 바뀐다.
// 오류는 aria-invalid로 표시한다(스크린리더에도 같은 정보가 가도록 색 대신 속성 기준으로 그린다).

/**
 * 크기를 뺀 겉모양(색·테두리·그림자·포커스·오류·비활성)만.
 * 연·월 선택이나 목록 줄 안의 작은 선택 상자처럼 크기를 따로 정해야 할 때 크기 클래스와 함께 쓴다.
 * FIELD_CLASS에 px-2 같은 크기를 덧붙이면 어느 쪽이 이길지 보장되지 않으므로 이쪽을 쓴다.
 */
export const FIELD_SKIN =
  'rounded-lg border-0 bg-white text-gray-900 shadow-xs ring-1 ring-inset ring-gray-300 ' +
  'placeholder:text-gray-500 dark:placeholder:text-zinc-400 transition-shadow duration-100 ease-linear ' +
  'focus:outline-none focus:ring-2 focus:ring-brand-500 ' +
  'aria-invalid:ring-red-300 aria-invalid:focus:ring-red-500 ' +
  'disabled:bg-gray-50 disabled:text-gray-500 disabled:shadow-none ' +
  'dark:bg-zinc-900 dark:text-zinc-100 dark:ring-zinc-700 dark:focus:ring-brand-500 ' +
  'dark:aria-invalid:ring-red-800 dark:aria-invalid:focus:ring-red-500 ' +
  'dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500'

/** 기본 입력칸: 최소 높이 40px. 모바일은 16px(text-base)로 둬서 iOS가 입력할 때 화면을 확대하지 않게 한다. */
export const FIELD_CLASS = `min-h-10 px-3 py-2 text-base sm:text-sm ${FIELD_SKIN}`

/** 입력칸 위 레이블 */
export const FIELD_LABEL_CLASS = 'text-sm font-medium text-gray-700 dark:text-zinc-300'
