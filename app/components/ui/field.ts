// 입력칸(input/select/textarea) 공통 모양. 테두리 없이 옅은 회색으로 채우고, 포커스하면 흰 바탕과
// 파란 테두리로 "지금 입력 중"이 분명히 보이게 한다. 오류는 aria-invalid로 표시한다
// (스크린리더에도 같은 정보가 가도록 색 대신 속성 기준으로 그린다).
// 모바일은 16px(text-base)로 둬서 iOS가 입력할 때 화면을 확대하지 않게 한다.
// 회색 바탕(gray-100) 위 안내 문구는 전역 gray-500이 4.4:1이라 gray-600으로 올린다.
export const FIELD_CLASS =
  'min-h-11 rounded-xl border border-transparent bg-gray-100 px-3.5 py-2 text-base sm:text-sm text-gray-900 ' +
  'placeholder:text-gray-600 transition duration-100 ease-linear hover:bg-gray-200/70 ' +
  'focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-[3px] focus:ring-blue-600/15 ' +
  'aria-invalid:bg-red-50 aria-invalid:border-red-500 aria-invalid:focus:ring-red-600/15 ' +
  'disabled:bg-gray-50 disabled:text-gray-500 disabled:hover:bg-gray-50 ' +
  'dark:bg-zinc-700/70 dark:text-zinc-100 dark:hover:bg-zinc-700 ' +
  'dark:focus:bg-zinc-800 dark:focus:border-blue-400 dark:focus:ring-blue-400/20 ' +
  'dark:aria-invalid:bg-red-500/10 dark:aria-invalid:border-red-400 ' +
  'dark:disabled:bg-zinc-900 dark:disabled:text-zinc-400'

/** 입력칸 위 레이블 */
export const FIELD_LABEL_CLASS = 'text-sm font-medium text-gray-700 dark:text-zinc-300'
