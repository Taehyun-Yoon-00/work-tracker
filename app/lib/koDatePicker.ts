import type { CalendarProps } from 'react-multi-date-picker'

type Locale = NonNullable<CalendarProps['locale']>

/**
 * react-multi-date-picker 한글 표기 설정 (결재 기간 선택 팝업, 결재 요청 모달 공용).
 *  - 월 이름: 1월 ~ 12월 / 요일: 월 ~ 일 (헤더에 쓰는 짧은 이름이 두 번째 값)
 *  - 상단 표기: "2026년 12월" (년도가 앞)
 * 라이브러리의 weekDays는 토요일부터 시작하는 순서다 (weekStartDayIndex는 이 순서 기준).
 */
export const koLocale: Locale = {
  name: 'gregorian_ko',
  months: Array.from({ length: 12 }, (_, i) => [`${i + 1}월`, `${i + 1}월`]),
  weekDays: [
    ['토요일', '토'],
    ['일요일', '일'],
    ['월요일', '월'],
    ['화요일', '화'],
    ['수요일', '수'],
    ['목요일', '목'],
    ['금요일', '금'],
  ],
  digits: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  meridiems: [
    ['오전', '오전'],
    ['오후', '오후'],
  ],
}

/** <Calendar {...koCalendarProps} /> / <DatePicker {...koCalendarProps} /> 로 펼쳐서 쓴다. */
export const koCalendarProps = {
  locale: koLocale,
  // ‹ 2026년 12월 ›  (기본값은 월 → 년 순서)
  headerOrder: ['LEFT_BUTTON', 'YEAR_MONTH', 'RIGHT_BUTTON'] as Array<
    'LEFT_BUTTON' | 'YEAR_MONTH' | 'RIGHT_BUTTON'
  >,
  // 년·월 사이 기본 구분자는 쉼표라서 공백으로 바꾼다.
  monthYearSeparator: ' ',
  formatYear: (year: string) => `${year}년`,
  // 라이브러리가 formatMonth가 함수일 때만 formatYear를 호출하므로, 월 이름을 그대로 쓰는 함수도 같이 넘긴다.
  formatMonth: (month: string) => month,
}
