---
name: 근무관리 시스템
description: 근무기록·결재·출장 정산을 한곳에 정리하는 사내 근무관리 도구 (Untitled UI 기반)
colors:
  brand-50: "#f9f5ff"
  brand-100: "#f4ebff"
  brand-200: "#e9d7fe"
  brand-300: "#d6bbfb"
  brand-500: "#9e77ed"
  brand-600: "#7f56d9"
  brand-700: "#6941c6"
  white: "#ffffff"
  gray-50: "#fafafa"
  gray-100: "#f5f5f5"
  gray-200: "#e5e5e5"
  gray-300: "#d4d4d4"
  gray-500: "#737373"
  gray-600: "#525252"
  gray-700: "#404040"
  gray-900: "#171717"
  dark-page: "#171717"
  dark-surface: "#262626"
  dark-border: "#404040"
  dark-muted: "#a3a3a3"
  error-600: "#dc2626"
  error-700: "#b91c1c"
  success-700: "#15803d"
  warning-700: "#c2410c"
  pending-700: "#a16207"
  remote-blue: "#3b82f6"
  saturday-blue: "#2563eb"
  today-yellow: "#fef08a"
typography:
  headline:
    fontFamily: "Pretendard JP Variable, Pretendard JP, system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.333
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Pretendard JP Variable, Pretendard JP, system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.556
  body:
    fontFamily: "Pretendard JP Variable, Pretendard JP, system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.429
  label:
    fontFamily: "Pretendard JP Variable, Pretendard JP, system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.429
  caption:
    fontFamily: "Pretendard JP Variable, Pretendard JP, system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.5
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.brand-600}"
    textColor: "{colors.white}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.brand-700}"
  button-secondary:
    backgroundColor: "{colors.white}"
    textColor: "{colors.gray-700}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.gray-50}"
  button-tint:
    backgroundColor: "{colors.brand-50}"
    textColor: "{colors.brand-700}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "36px"
  button-danger:
    backgroundColor: "{colors.error-600}"
    textColor: "{colors.white}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "40px"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.gray-900}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "40px"
  card:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.xl}"
    padding: "16px"
  badge-brand:
    backgroundColor: "{colors.brand-50}"
    textColor: "{colors.brand-700}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  segmented-track:
    backgroundColor: "{colors.gray-50}"
    rounded: "{rounded.lg}"
    padding: "4px"
  segmented-active:
    backgroundColor: "{colors.white}"
    textColor: "{colors.gray-700}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
---

# Design System: 근무관리 시스템

## Overview

**Creative North Star: "잘 정리된 서류함, Untitled UI의 손맛으로"**

시각 언어는 [Untitled UI](https://www.untitledui.com/react/components)를 따른다. 컴포넌트의 수치(모서리, 테두리, 그림자, 포커스 링, 전환 시간)는 Untitled UI React 원본(MIT, github.com/untitleduico/react)에서 가져와 이 앱의 공통 컴포넌트에 옮겼다. 원본 컴포넌트 코드를 들여오지는 않고, 우리 컴포넌트(Button·입력칸·Badge·Card·SegmentedControl·토글·모달)를 그 모양으로 그린다.

이 앱은 잘 정리된 서류함이다. 근무기록, 결재, 정산이 각자 칸에 꽂혀 있고 어느 칸을 열어도 같은 방식으로 정리돼 있다. 흰 카드는 얇은 테두리와 아주 옅은 그림자로 바탕 위에 놓이고, 버튼은 안쪽 선과 하이라이트로 손잡이 같은 질감을 갖는다. 색은 보라 브랜드 하나가 행동과 선택을 가리키고, 나머지 색은 상태(승인·반려·휴가·대기)를 뜻한다. 회색은 푸른 기 없는 neutral이다.

문구는 해요체로 말을 건다. 움직임은 짧고 조용하게(100~180ms) 상태가 바뀌었다는 것만 알린다.

**Key Characteristics:**
- 보라 브랜드(#7F56D9) 하나가 행동·선택·포커스를 가리킨다
- neutral 회색, 흰 카드 + 안쪽 1px 테두리 + shadow-xs
- 채움 버튼은 skeuomorphic 그림자로 손잡이 질감
- 입력칸은 흰 바탕 + gray-300 테두리, 포커스 때 2px 브랜드 링
- PC(왼쪽 서랍 메뉴)와 모바일(하단 탭)이 같은 구조를 공유한다

## Colors

Untitled UI 기본 팔레트를 그대로 쓴다. 색 값은 `app/globals.css`의 `@theme`에 있다.

### Primary
- **Brand 600** (#7f56d9): 주 버튼, 선택된 날짜, 토글 켜짐, 활성 메뉴. 흰 바탕 위 글자로도 4.9:1.
- **Brand 700** (#6941c6): 주 버튼 hover, 옅은 바탕 위 브랜드 글자(tint 버튼, 브랜드 배지, 링크).
- **Brand 500** (#9e77ed): 포커스 링과 입력칸 포커스 테두리. 글자색으로는 쓰지 않는다(3.3:1).
- **Brand 50 / 100 / 200 / 300**: tint 버튼·배지 바탕(50), 근무일 표시(100), 배지 테두리(200), tint 버튼 테두리(300).

### Neutral
- **Gray 50** (#fafafa): 페이지 바탕, hover 바탕, 세그먼트 트랙.
- **Gray 200** (#e5e5e5): 카드 테두리, 구분선, 테두리 기본색.
- **Gray 300** (#d4d4d4): 입력칸·보조 버튼 테두리.
- **Gray 500** (#737373): 보조 글자, placeholder. 흰 바탕 4.7:1로 이보다 옅은 글자는 쓰지 않는다.
- **Gray 700** (#404040): 레이블, 보조 버튼 글자.
- **Gray 900** (#171717): 본문·제목 글자.
- **Dark** (#171717 / #262626 / #404040 / #a3a3a3): 다크 모드의 페이지, 카드, 테두리, 보조 글자. 다크 모드는 `html.dark` 클래스로 켠다.

### Status
- **Error** (#dc2626 / 글자 #b91c1c): 반려, 삭제, 오류, 일요일·공휴일.
- **Success** (#15803d): 승인.
- **Warning** (#c2410c): 휴가, 주의, 저장 안 한 변경.
- **Pending** (#a16207): 결재 대기.
- **Remote Blue** (#3b82f6, 글자 blue-700): 원격근무.
- **Saturday Blue** (#2563eb): 달력의 토요일.
- **Today Yellow** (#fef08a): 달력의 오늘.

### Named Rules
**The 하나의 보라 Rule.** 행동과 선택은 brand 하나로만 표시한다. 파랑은 원격근무와 토요일에만 남긴다.

**The 500 금지 Rule.** 흰 바탕 위 글자에 500단계 상태색을 쓰지 않는다. 글자는 600~700단계, 다크 모드는 300~400단계로 짝을 맞춰 4.5:1을 지킨다.

**The 한 개의 채움 버튼 Rule.** 진한 브랜드 채움 버튼은 한 화면(또는 한 모달)에 하나다. 나머지 행동은 secondary, tint, ghost로 내린다.

## Typography

**Body Font:** Pretendard JP Variable (Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR로 대체). Untitled UI의 Inter를 바탕으로 만든 한글 글꼴이라 같은 인상을 낸다.

### Hierarchy
- **Headline** (600, 24px, tracking -0.025em): 페이지 제목.
- **Title** (600, 18px): 모달 제목, 큰 섹션 제목(`SectionHeader size="base"`).
- **Body** (400, 14px): 기본 글자. 입력칸은 모바일 16px로 iOS 확대를 막는다.
- **Label** (500·600, 14px): 입력칸 레이블(500), 버튼·카드 소제목(600).
- **Caption** (500, 12px): 배지, 보조 설명. 11px은 알림 숫자·작은 안내에만.

## Layout

PC(768px 이상)는 왼쪽 256px 서랍 메뉴 + 위 44px 상단 바, 모바일은 상단 바 + 하단 80px 탭바. 본문은 대부분 `max-w-2xl` 한 단, 근무기록만 1024px 이상에서 두 단으로 넓힌다. 간격은 4px 단위, 카드 안쪽 16px, 카드 사이 12~16px.

**The 같은 칸 같은 자리 Rule.** 페이지 제목 → 필터·기간 → 요약 → 목록 순서를 모든 화면이 따른다.

## Elevation & Depth

Untitled UI처럼 카드도 아주 옅은 그림자(shadow-xs)와 안쪽 1px 테두리를 함께 쓴다. 떠 있는 정도는 그림자 단계로 구분한다.

### Shadow Vocabulary
- **xs** (`0 1px 2px rgba(10,13,18,0.05)`): 카드, 입력칸, tint 버튼.
- **xs-skeuomorphic** (`inset 0 0 0 1px rgba(10,13,18,0.18), inset 0 -2px 0 rgba(10,13,18,0.05), 0 1px 2px rgba(10,13,18,0.05)`): 채움·secondary 버튼. 채움 버튼은 위로 갈수록 보이는 흰 테두리(`before` + mask)를 겹친다.
- **sm**: 세그먼트 선택 항목.
- **lg** (`0 12px 16px -4px …`): 드롭다운·메뉴·선택 목록, `Card surface="elevated"`.
- **xl** (`0 20px 24px -4px …`): 모달·확인창. 뒤에 `gray-950/70` 막과 6px 흐림.

## Shapes

카드·모달 12px, 버튼·입력칸·메뉴 8px, 세그먼트 트랙 10px·선택 항목 6px, 배지·토글은 완전한 알약. 테두리는 안쪽 1px(ring-inset)로 그려 크기가 변하지 않게 한다. 한쪽만 색칠한 강조선은 쓰지 않는다.

## Components

### Buttons
- **Shape:** 8px 모서리, 글자 14px·600. sm 36px(px 12), md 40px(px 14).
- **Primary:** Brand 600 채움 + 흰 글자 + xs-skeuomorphic, hover Brand 700.
- **Secondary:** 흰 바탕 + gray-300 안쪽 테두리 + xs-skeuomorphic + gray-700 글자, hover gray-50.
- **Tint:** Brand 50 바탕 + Brand 300 테두리 + Brand 700 글자. 2순위 행동.
- **Ghost:** 바탕 없이 gray-600 글자, hover gray-50.
- **Danger / Danger-tint:** 삭제 확정은 빨강 채움, 확인창 앞 단계는 흰 바탕 + 빨강 테두리·글자.
- **Success / Warning / Pending:** 결재 상태 전환에만.
- **States:** 전환 100ms linear. 포커스는 2px Brand 500 외곽선(2px 띄움). 비활성 50% 투명 + 금지 커서. 로딩은 도는 아이콘 + "처리 중...".

### Mini Buttons
- **Style:** 레이블 줄에 붙는 24px 보조 버튼(빠른 입력, 익일 토글). 공통 버튼의 질감 그림자 없이 흰 바탕 + gray-300 안쪽 테두리, 12px·600 글자, 6px 모서리. 토글이 켜지면 Brand 50 바탕 + Brand 300 테두리 + Brand 700 글자 + 체크.
- **Target:** 보이는 크기는 24px로 두고 누르는 영역은 `before:`로 44px 가까이 넓힌다(넓히는 방향은 옆 칸과 겹치지 않게 위치마다 정한다).
- **구현:** `Button.tsx`의 `MINI_BUTTON_CLASS` + `MINI_BUTTON_ON`/`MINI_BUTTON_OFF`.

### Inputs / Fields
- **Style:** 흰 바탕, gray-300 안쪽 1px 테두리, shadow-xs, 8px 모서리, 최소 높이 40px. `FIELD_CLASS`(정산 `INPUT_CLS`).
- **Focus:** 테두리가 2px Brand 500으로 바뀐다(100ms).
- **Error:** `aria-invalid`면 red-300 테두리, 포커스 때 2px red-500. 오류 문구는 아래 12px 빨강.
- **Disabled:** gray-50 바탕, gray-500 글자, 그림자 없음.
- **Dark:** 카드(#262626)보다 한 단계 어두운 #171717 바탕 + zinc-700 1px 테두리, 글자 zinc-100, 안내 문구 zinc-400(#a3a3a3, 7.5:1). 카드 위에 "파인 칸"처럼 보이는 것이 의도다. 포커스는 라이트와 같은 2px Brand 500.
- **Label:** 위에 14px·500 gray-700.
- **작은 입력칸:** 연·월 선택(36px)이나 목록 줄 안 선택 상자처럼 크기가 다른 칸은 겉모양만 담은 `FIELD_SKIN`에 크기 클래스를 붙인다. `FIELD_CLASS`에 `px-2` 같은 크기를 덧붙이지 않는다(어느 쪽이 이길지 보장되지 않음).
- **테두리 기본색:** 혹시 클래스를 직접 쓴 입력칸이 생겨도 `globals.css` 기본 규칙으로 gray-300 테두리를 받는다. 새 입력칸은 반드시 공통 클래스를 쓴다.

### Select
- **Trigger:** 입력칸과 같은 모양, 오른쪽 회색 화살표. 열리면 화살표가 150ms에 위로 돈다.
- **Option list:** 8px 모서리, lg 그림자 + 1px 테두리, 4px 안쪽 여백, 최대 256px. 옵션은 6px 모서리, hover gray-50, 선택 항목은 Brand 700 굵은 글자 + 오른쪽 체크.
- **구현:** `appearance: base-select`로 모든 `<select>`에 적용. 미지원 브라우저는 기본 목록.

### Checkbox
- **Style:** Untitled UI checkbox sm. 16px, 4px 모서리, gray-300 안쪽 테두리. 체크되면 Brand 600 채움 + 흰 체크(indeterminate면 가로줄). hover 때 테두리 gray-400, 포커스 2px Brand 500 외곽선, 비활성 50%.
- **구현:** `globals.css` 전역 규칙으로 모든 `input[type=checkbox]`에 적용한다. 따로 클래스를 붙이지 않는다.

### File Upload
- **Style:** Untitled UI file upload. 12px 모서리, gray-200 안쪽 테두리의 흰 영역 안에 40px 아이콘 상자(xs-skeuomorphic), "눌러서 업로드"(Brand 700 굵게) + 안내 문구, 아래 허용 형식. hover gray-50, 끌어다 놓는 중에는 Brand 25 바탕 + 2px Brand 500 테두리.
- **Behavior:** 실제 input은 `sr-only`로 숨기고 키보드 포커스는 바깥 영역에 외곽선으로 그린다. 업로드 중에는 아이콘이 도는 아이콘으로 바뀐다. 결과 문구는 성공 초록·실패 빨강.

### Status Chips (근태 표시)
- **Style:** 흰 바탕 + gray-300 안쪽 테두리 + shadow-xs, 글자 gray-700 + 앞쪽 6px 상태색 점(휴가 주황·원격 파랑). 켜지면 상태색 tint 바탕(50) + 같은 계열 테두리(300) + 진한 글자(800), 앞쪽 점 자리에 12px 체크(처리 중이면 같은 자리에 스피너). 진한 채움은 쓰지 않는다(화면의 채움 버튼은 저장 하나).
- **States:** 처리 중에는 체크 자리에 도는 아이콘, 휴일에는 휴가 칩 비활성(이미 켜진 표시 취소는 가능), 불러오기 실패 시 모두 비활성.

### Badges
- **Style:** Untitled UI pill-color. 알약, 12px·500, 2px 8px 여백, 옅은 바탕(50) + 진한 글자(700) + 같은 계열 안쪽 테두리(200).
- **Tones:** neutral·info(brand)·pending·success·warning·danger. 원격근무(blue)만 예외 색.

### Cards / Containers
- **Style:** 흰 바탕(다크 #262626), 12px 모서리, gray-200 1px 테두리(바깥쪽 ring) + shadow-xs, 안쪽 16px. 카드 안에 카드를 겹치지 않는다.
- **구현:** `<Card>`를 쓰고, 목록 패널처럼 `<Card>`가 맞지 않는 곳은 `PANEL_CLASS`(Card.tsx에서 export)에 안쪽 여백을 붙인다. `bg-white rounded-lg border ...`를 화면마다 다시 조합하지 않는다. 테두리를 안쪽(ring-inset)으로 그리면 overflow-hidden 목록 패널에서 줄 바탕에 가려지므로 바깥쪽으로 그린다.
- **Section title:** 14px·600 gray-900 (큰 섹션은 18px).

### Segmented Control
- **Style:** gray-50 트랙 + gray-200 안쪽 테두리(10px 모서리, 4px 여백). 선택 항목은 흰 바탕 + shadow-sm + gray-700 글자, 나머지는 gray-500 글자.

### Toggle
- **Style:** 36×20 트랙(꺼짐 gray-100, 켜짐 Brand 600), 16px 흰 손잡이 + shadow-sm. 색 100ms, 이동 150ms ease-in-out.

### Dialogs
- **Style:** 12px 모서리, 흰 바탕, xl 그림자, 뒤에 `gray-950/70` 막 + 6px 흐림. 열릴 때 `animate-dialog-in`.
- **Behavior:** `useDialogA11y`로 포커스 이동·Esc 닫기·Tab 가두기·닫힌 뒤 연 버튼으로 복귀. 왼쪽 취소(secondary) · 오른쪽 확인(primary 또는 danger).
- **세 갈래 확인창 (예외):** 저장 안 한 입력이 있을 때 이동·로그아웃처럼 선택지가 셋이면(`alternative` prop) PC·모바일 모두 버튼을 세로로 쌓는다. 위에서부터 권하는 순서: 확인(저장하고 이동, primary) → 대안(저장하지 않고 이동, danger-tint) → 취소(계속 입력, secondary, 기본 포커스). 가로 세 개는 버튼 이름이 길어 잘리고, 어느 쪽이 안전한지 순서로 읽히지 않아서다.

### Toast
- **Style:** 진한 회색 알약(gray-700, 다크 zinc-600) + 흰 글자, 왼쪽 24px 상태 원(성공 green-700 체크·실패 red-600 X), lg 그림자. 성공은 `status`(polite), 실패는 `alert`(assertive)로 읽힌다.
- **Timing:** 성공 2초, 실패·행동 있는 알림 6초. "되돌리기"·"다시 시도" 같은 행동이 있으면 마우스를 올리거나 키보드로 들어온 동안 멈추고, 닫기 버튼을 둔다.
- **Position:** PC는 본문 아래쪽 가운데. 모바일은 하단 탭 바로 위, 저장 바가 붙어 있으면 그 위, 저장 실패 문구가 있으면 그 문구를 덮지 않게 화면 위쪽.

### Navigation
- **PC:** 왼쪽 256px 서랍 메뉴, 활성 항목은 Brand 50 바탕 + Brand 700 글자.
- **Mobile:** 하단 80px 탭바, 활성 탭 Brand 700.

### Work Calendar (근무기록 달력)
날짜 칸 안쪽 둥근 도형으로 근무(Brand 100)·휴가(옅은 주황)·반차(반반)를 그린다. 오늘은 Today Yellow, 선택한 날은 Brand 600 + 흰 글자, 토요일 파랑, 일요일·공휴일 빨강, 원격근무는 파란 점. 색은 `globals.css`의 `--wt-*` 변수에만 둔다.

### Motion
- **Hover·색:** 100ms linear.
- **메뉴·팝업 등장:** `animate-pop-in` 150ms ease-out, 4px 위에서 내려옴.
- **모달 등장:** `animate-dialog-in` 180ms, 96%에서 커짐.
- **선택 목록:** 150ms 페이드 + 내려옴, 화살표 회전.
- **움직임 줄이기:** `prefers-reduced-motion`이면 등장·회전·스피너를 끈다.

## Do's and Don'ts

### Do:
- **Do** 새 화면의 버튼·입력칸·배지·카드는 공통 컴포넌트(`Button`, `FIELD_CLASS`, `Badge`, `Card`)를 쓴다.
- **Do** 행동과 선택은 brand 색으로, 상태는 Badge 6톤으로 표시한다.
- **Do** 테두리는 안쪽 1px(ring-inset)로 그리고, 카드·입력칸에는 shadow-xs를 함께 준다.
- **Do** 새 메뉴·팝업에는 `animate-pop-in`, 새 모달에는 `animate-dialog-in`을 붙인다.
- **Do** 글자색은 흰 바탕 4.5:1 이상(600~700단계), 다크는 300~400단계로 짝을 맞춘다.
- **Do** 로딩·빈 데이터·오류·성공 상태를 구분해 보여 준다.

### Don't:
- **Don't** 파랑(blue)을 행동·선택에 쓰지 않는다. 원격근무·토요일 전용이다.
- **Don't** 색 없는 `border`에 기대어 진한 선을 만들지 않는다(기본은 gray-200·gray-300).
- **Don't** 화면마다 새 색 조합을 만들지 않는다.
- **Don't** 카드 안에 카드를 겹치거나 한쪽 테두리만 색칠한 강조선을 쓰지 않는다.
- **Don't** PC나 모바일 한쪽에서만 할 수 있는 핵심 작업을 만들지 않는다.
