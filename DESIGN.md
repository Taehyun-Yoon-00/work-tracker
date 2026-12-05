---
name: 근무관리 시스템
description: 근무기록·결재·출장 정산을 한곳에 정리하는 사내 근무관리 도구
colors:
  folder-blue: "#2563eb"
  folder-blue-deep: "#1d4ed8"
  folder-blue-wash: "#eff6ff"
  folder-blue-night: "#60a5fa"
  paper: "#ffffff"
  desk-gray: "#f9fafb"
  tab-gray: "#f3f4f6"
  divider-gray: "#e5e7eb"
  field-edge: "#d1d5db"
  pencil-gray: "#6b7280"
  label-gray: "#4b5563"
  ink: "#171717"
  night-desk: "#18181b"
  night-paper: "#27272a"
  night-edge: "#3f3f46"
  night-pencil: "#a1a1aa"
  stamp-red: "#dc2626"
  stamp-red-deep: "#b91c1c"
  approved-green: "#15803d"
  leave-orange: "#c2410c"
  pending-amber: "#a16207"
  today-yellow: "#fef08a"
  remote-indigo: "#6366f1"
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
  section:
    fontFamily: "Pretendard JP Variable, Pretendard JP, system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.429
  label:
    fontFamily: "Pretendard JP Variable, Pretendard JP, system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.333
  caption:
    fontFamily: "Pretendard JP Variable, Pretendard JP, system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.folder-blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "8px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.folder-blue-deep}"
  button-secondary:
    backgroundColor: "{colors.tab-gray}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "8px 20px"
    height: "44px"
  button-tint:
    backgroundColor: "{colors.folder-blue-wash}"
    textColor: "{colors.folder-blue-deep}"
    rounded: "{rounded.lg}"
    padding: "4px 12px"
    height: "32px"
  button-danger:
    backgroundColor: "{colors.stamp-red}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "8px 20px"
    height: "44px"
  card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "16px"
  input:
    backgroundColor: "{colors.tab-gray}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "8px 14px"
    height: "44px"
  input-focus:
    backgroundColor: "{colors.paper}"
  badge-info:
    backgroundColor: "{colors.folder-blue-wash}"
    textColor: "{colors.folder-blue-deep}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  segmented-track:
    backgroundColor: "{colors.tab-gray}"
    rounded: "{rounded.md}"
    padding: "2px"
  segmented-active:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.folder-blue-deep}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
---

# Design System: 근무관리 시스템

## Overview

**Creative North Star: "사무실 서류함"**

이 앱은 잘 정리된 사무실 서류함이다. 근무기록, 결재, 정산이 각자 이름표 붙은 칸에 꽂혀 있고, 어느 칸을 열어도 같은 방식으로 정리돼 있다. 종이(흰 패널)는 평평하게 놓여 있고, 손이 닿는 것(버튼, 칩, 토글)만 손잡이처럼 도드라진다. 색은 서류에 찍힌 도장과 같다. 승인, 반려, 휴가, 대기처럼 의미가 있을 때만 찍는다.

분위기는 **친근하고 가볍게**. 매일 쓰는 도구라서 딱딱한 관공서 양식처럼 느껴지면 안 된다. 문구는 해요체("저장하지 않은 변경이 있어요")로 말을 걸고, 모서리는 둥글며, 강조는 진한 단색 대신 옅은 바탕색(tint)을 먼저 쓴다. 다만 서류함답게 분류와 위치는 늘 같은 자리에 있어서, 처음 쓰는 직원도 다음 칸이 어디 있는지 예측할 수 있다.

누르는 요소는 **손에 잡히듯 확실하게**. 누를 수 있는 것과 읽기만 하는 것이 한눈에 구분되고, 누르면 눌렸다는 반응이 손끝에 온다. 정보 패널에는 그림자를 주지 않는다. 입체감은 누르는 요소와 떠 있는 창(모달·드롭다운)만의 몫이다.

**Key Characteristics:**
- 파랑 하나만 행동을 가리키고, 나머지 색은 모두 상태를 뜻한다
- 흰 종이 패널 + 옅은 회색 책상 바탕, 패널끼리는 얇은 선으로 나눈다
- 누르는 요소에만 입체감과 눌림 반응을 준다
- 해요체 문구와 둥근 모서리로 가볍고 친근하게
- PC(왼쪽 서랍 메뉴)와 모바일(하단 탭)이 같은 서류함 구조를 공유한다

### 반영 기록

2026-12-05에 정한 방향은 같은 날 화면에 반영했다: 채움 버튼의 Pressable 그림자, 공통 Button·세그먼트 토글의 키보드 포커스 표시, 세그먼트 토글·근무기록 칩의 눌림 반응, 2순위 행동의 tint 전환(대체공휴일 추가, 차종 추가, 비밀번호 변경, 모바일 부문 생성).

## Colors

밝은 회색 책상 위 흰 종이, 그리고 파란 서류철 하나. 나머지 색은 도장처럼 상태를 표시할 때만 쓴다.

### Primary
- **Folder Blue** (#2563eb): 화면의 주된 행동(저장, 결재 요청, 확인)과 선택된 날짜. 한 화면에서 진한 파랑 채움은 하나만 둔다.
- **Folder Blue Deep** (#1d4ed8): 주 버튼 hover, 옅은 바탕 위 파랑 글자(tint 버튼, info 배지, 선택된 탭), 키보드 포커스 표시.
- **Folder Blue Wash** (#eff6ff): 2순위 행동(tint 버튼)과 info 배지 바탕. 친근한 강조의 기본값.
- **Folder Blue Night** (#60a5fa): 다크 모드에서 파랑 글자와 선택 표시.

### Neutral
- **Paper** (#ffffff): 패널(카드)과 입력칸 바탕.
- **Desk Gray** (#f9fafb): 페이지 바탕. 패널이 그 위에 놓인다.
- **Tab Gray** (#f3f4f6): 세그먼트 토글 트랙, 달력 격자선, 행 hover.
- **Divider Gray** (#e5e7eb): 패널 테두리와 구분선.
- **Field Edge** (#d1d5db): 입력칸과 보조 버튼 테두리.
- **Pencil Gray** (#6b7280): 보조 글자, placeholder, 비활성 탭. 흰 바탕 4.8:1로 이보다 옅은 글자는 쓰지 않는다.
- **Label Gray** (#4b5563): 입력칸 레이블, 요일 머리글.
- **Ink** (#171717): 본문 글자.
- **Night Desk / Night Paper / Night Edge / Night Pencil** (#18181b / #27272a / #3f3f46 / #a1a1aa): 다크 모드의 바탕, 패널, 테두리, 보조 글자. 다크 모드는 OS 설정이 아니라 `html.dark` 클래스로 켠다.

### Status (도장 색)
- **Stamp Red** (#dc2626 / 글자 #b91c1c): 반려, 삭제, 오류, 일요일·공휴일.
- **Approved Green** (#15803d): 승인 완료.
- **Leave Orange** (#c2410c): 휴가, 주의, 저장 안 한 변경.
- **Pending Amber** (#a16207): 결재 대기.
- **Remote Indigo** (#6366f1): 원격근무. 6톤 체계에 없는 유일한 예외 색이다.
- **Today Yellow** (#fef08a, 글자 #713f12): 달력의 오늘.

### Named Rules
**The 도장 Rule.** 색은 상태를 뜻할 때만 찍는다. 상태 표시는 Badge의 6톤(neutral·info·pending·success·warning·danger) 안에서 고르고, 화면마다 새 색 조합을 만들지 않는다.

**The 500 금지 Rule.** 흰 바탕 위 글자에 500단계 이하 상태색(blue-500, orange-500, gray-400 등)을 쓰지 않는다. 글자는 600~700단계, 다크 모드는 300~400단계로 짝을 맞춰 4.5:1을 지킨다.

**The 한 개의 파란 버튼 Rule.** 진한 파랑 채움 버튼은 한 화면(또는 한 모달)에 하나다. 나머지 행동은 tint, secondary, ghost로 내린다.

## Typography

**Body Font:** Pretendard JP Variable (Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR로 대체)

**Character:** 한 가족으로 제목부터 숫자까지 모두 쓴다. 한글·한자가 깨지지 않는 것이 우선이고, 위계는 크기보다 굵기와 색으로 만든다.

### Hierarchy
- **Headline** (600, 24px, tracking -0.025em): 페이지 제목("대시보드", "결재"). 페이지마다 하나.
- **Title** (600, 18px): 모달 제목, 큰 숫자 요약.
- **Section** (600, 14px, Pencil Gray): 패널 안 소제목. 아이콘 없이 무채색으로, 내용보다 한 발 물러선다.
- **Body** (400, 14px): 기본 글자. 입력칸은 모바일에서 16px로 올려 iOS 확대를 막는다.
- **Label** (500, 12px): 버튼(작은 크기), 배지, 탭, 보조 설명.
- **Caption** (400, 11px): 입력칸 아래 안내, 저장 상태 문구, 알림 숫자. 이보다 작은 글자는 쓰지 않는다.

### Named Rules
**The 굵기 세 가지 Rule.** 굵기는 400(본문)·500(라벨·버튼)·600(제목) 세 가지만 쓴다. 700은 알림 숫자 배지에만.

## Layout

PC(768px 이상)는 왼쪽에 256px 서랍 메뉴, 위에 44px 상단 바가 고정되고 본문이 그 오른쪽을 채운다. 모바일은 상단 바 + 하단 80px 탭바이며, 본문 아래에 탭바 높이만큼 여백을 둔다.

본문 폭은 대부분 `max-w-2xl`(672px) 한 단이다. 근무기록처럼 입력과 달력을 나란히 보는 화면만 1024px 이상에서 `max-w-5xl` 두 단(왼쪽 22rem 고정 + 오른쪽 가변)으로 넓힌다. 페이지 바깥 여백은 모바일 8px, 그 이상 16px.

간격은 4px 단위로, 패널 안 요소 사이 8px, 패널 사이 12~16px, 패널 안쪽 여백 16px(빽빽한 목록은 12px)이 기본 리듬이다. 누를 수 있는 요소는 모바일에서 높이 44px 이상을 지킨다.

**The 같은 칸 같은 자리 Rule.** 서류함의 칸은 옮기지 않는다. 페이지 제목 → 필터·기간 → 요약 → 목록 순서를 모든 화면이 따른다.

## Elevation & Depth

정보는 평평하고, 손이 닿는 것만 떠 있다. 패널은 그림자 없이 1px 테두리(Divider Gray)로 바탕과 구분한다. 입체감은 두 곳에만 쓴다. 누르는 요소(버튼·칩·세그먼트 선택 항목)와 화면 위에 뜬 창(모달·드롭다운·토스트)이다.

### Shadow Vocabulary
- **Pressable** (`box-shadow: inset 0 1px 0 rgba(255,255,255,0.15), inset 0 0 0 1px rgba(0,0,0,0.12), inset 0 -2px 0 rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.08)`): 채움 버튼. 위쪽 하이라이트·안쪽 얇은 선·아래쪽 안쪽 그림자로 손잡이 질감을 낸다(Untitled UI의 skeuomorphic 구성). 주 버튼은 아래에 파랑 기운(`0 2px 6px -2px rgba(37,99,235,0.35)`)을 더한다. 누르면 위에서 눌린 안쪽 그림자(`inset 0 2px 3px rgba(0,0,0,0.18)`)로 바뀐다.
- **Selected** (`box-shadow: 0 1px 2px rgba(0,0,0,0.08)`): 세그먼트 토글의 선택 항목.
- **Menu** (`box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)`): 드롭다운, 떠 있는 카드(`Card surface="elevated"`).
- **Picker** (`box-shadow: 0 0 0 1px rgba(0,0,0,0.06), 0 12px 16px -4px rgba(0,0,0,0.08), 0 4px 6px -2px rgba(0,0,0,0.03)`): 선택 상자의 옵션 목록.
- **Dialog** (`box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)`): 모달, 확인창, 토스트. 뒤에 반투명 검정 막을 깐다.

### Named Rules
**The 종이는 눕혀 둔다 Rule.** 일반 정보 패널에는 그림자를 쓰지 않는다. 그림자가 있으면 누를 수 있거나 떠 있는 것이어야 한다.

## Shapes

모서리는 모두 둥글게, 크기에 따라 세 단계로 나눈다. 패널은 8px, 손이 닿는 버튼·입력칸과 모달·확인창 같은 떠 있는 창은 12px, 세그먼트 안 선택 항목은 6px. 배지·알림 숫자·아이콘 버튼은 완전한 알약(9999px)이다. 테두리는 늘 1px이고, 굵은 선이나 한쪽만 색칠한 강조선(왼쪽 색 띠)은 쓰지 않는다. 달력의 근무·휴가 표시는 칸 전체를 칠하지 않고 칸 안쪽에 조금 작은 둥근 도형으로 그린다.

## Components

### Buttons
손잡이처럼 확실하게. 누를 수 있다는 것이 모양으로 드러나고, 누르면 반응한다.
- **Shape:** 둥근 모서리(12px), 글자 굵기 600. 크기는 sm(최소 높이 32px, 12px 글자)과 md(최소 높이 44px, 14px 글자) 두 가지뿐이다.
- **Primary:** Folder Blue 바탕 + 흰 글자, Pressable 그림자. 화면의 주된 행동 하나에만.
- **Tint:** Folder Blue Wash 바탕 + Folder Blue Deep 글자. "+ 항목 생성"처럼 눈에 띄되 주인공은 아닌 행동. 친근한 강조의 기본값.
- **Secondary:** 테두리 없이 Tab Gray 채움 + 진한 회색 글자. 취소, 닫기.
- **Ghost:** 바탕 없이 회색 글자, hover 때만 Tab Gray 바탕. 보조 아이콘 버튼.
- **Danger / Danger-tint:** 삭제 확정은 Stamp Red 채움, 확인창 앞 단계의 삭제 버튼은 옅은 빨강 바탕(danger-tint).
- **Success / Warning / Pending:** 결재 승인·취소·대기 전환 같은 상태 전환 행동에만. 배지와 같은 색 계열을 쓴다.
- **Hover:** 채움은 한 단계 진하게, tint·ghost는 바탕을 한 단계 진하게.
- **Focus:** 키보드 포커스는 2px Folder Blue Deep 외곽선(다크 #93c5fd). 마우스 클릭 때는 보이지 않는다.
- **Pressed:** 97%로 작아지며 1px 내려앉고, 그림자가 안쪽 그림자로 바뀐다. 비활성은 투명도 50%, 눌림 반응 없음.

### Chips / Badges
- **Style:** 알약 모양, 12px 글자, 2px 8px 여백. 옅은 바탕(50단계) + 진한 글자(700단계), 다크는 950단계 40% 바탕 + 300단계 글자.
- **Tones:** neutral·info·pending·success·warning·danger 6가지. 원격근무 indigo만 예외로 `colorClassName`을 쓴다.
- **Action chips:** 근무기록의 휴가·반차 칩처럼 누르는 칩은 버튼 규칙(눌림 반응, 44px 높이)을 따른다.

### Cards / Containers
- **Corner Style:** 8px.
- **Background:** Paper(다크 Night Paper).
- **Shadow Strategy:** 없음. 떠 있는 경우만 `surface="elevated"`(Menu 그림자).
- **Border:** 1px Divider Gray(다크 Night Edge).
- **Internal Padding:** 16px, 빽빽한 목록 12px. 카드 안에 다시 테두리 카드를 넣지 않는다.

### Inputs / Fields
- **Style:** 테두리 없이 Tab Gray로 채운 부드러운 칸, 12px 모서리, 최소 높이 44px. 글자 모바일 16px·PC 14px. 안내 문구는 회색 바탕 대비를 위해 Label Gray. 공통 클래스 `FIELD_CLASS`(정산은 `INPUT_CLS`)를 쓴다.
- **Label:** 위에 14px 500 굵기 진한 회색 글자. 모든 입력칸은 레이블과 연결한다(보이지 않으면 `aria-label`).
- **Focus:** 바탕이 흰색으로 바뀌고 Folder Blue 테두리 + 3px 옅은 파랑 링(15%).
- **Error / Disabled:** 오류는 `aria-invalid`로 표시하면 옅은 빨강 바탕 + Stamp Red 테두리가 된다. 오류 문구는 입력칸 바로 아래 12px Stamp Red 글자로, 입력값은 지우지 않는다. 비활성은 Desk Gray 바탕 + Pencil Gray 글자.
- **Time:** 시간 입력은 15분 단위 select(TimeSelect)를 쓴다.

### Select
- **Trigger:** 입력칸과 같은 모양(`FIELD_CLASS`), 오른쪽에 회색 펼침 화살표. 열리면 화살표가 150ms에 걸쳐 위로 돈다.
- **Option list:** 12px 모서리, 흰 바탕(다크 Night Paper), Picker 그림자, 4px 안쪽 여백, 최대 높이 256px에서 스크롤. 옵션은 최소 높이 36px, 8px 모서리, hover 시 Tab Gray 바탕(100ms). 선택된 옵션은 Folder Blue Deep 굵은 글자와 오른쪽 체크 표시.
- **구현:** `globals.css`의 customizable select(`appearance: base-select`)로 모든 `<select>`에 한 번에 적용한다. 지원하지 않는 브라우저는 기본 목록을 쓴다. 따로 JS 드롭다운을 만들지 않는다.

### Toggle
- **Style:** 36×20px 알약 트랙(꺼짐 Field Edge 회색, 켜짐 Folder Blue), 16px 흰 손잡이에 작은 그림자. 색은 100ms, 손잡이 이동은 150ms ease-in-out.

### Segmented Control
- **Style:** Tab Gray 트랙(8px 모서리, 2px 안쪽 여백) 안에서 선택된 항목만 흰 바탕 + Pressable 그림자 + Folder Blue Deep 굵은 글자. "둘 중 하나 고르기"는 모두 이 모양으로 쓴다.

### Navigation
- **PC:** 왼쪽 256px 서랍 메뉴 + 44px 상단 바(흰 바탕, 아래 1px 선). 
- **Mobile:** 하단 80px 탭바. 활성 탭은 Folder Blue Deep 아이콘·글자, 나머지는 Pencil Gray. 알림 숫자는 빨간 알약(11px 굵은 흰 글자).
- **권한:** 메뉴 노출 기준은 PC와 모바일이 같다.

### Dialogs
- **Style:** 12px 모서리, Paper 바탕, Dialog 그림자, 뒤에 반투명 검정 막. 제목은 Title 단계.
- **Behavior:** `useDialogA11y`로 열릴 때 창 안으로 포커스, Esc로 닫기, Tab은 창 안에서만 돌고, 닫히면 연 버튼으로 포커스를 돌려준다. 버튼 순서는 왼쪽 취소(secondary) · 오른쪽 확인(primary 또는 danger).

### Work Calendar (근무기록 달력)
이 앱의 대표 부품. 날짜 칸 안쪽에 둥근 도형으로 근무(옅은 파랑)·휴가(옅은 주황)·반차(반반)를 그리고, 오늘은 Today Yellow, 선택한 날은 Folder Blue 채움 + 흰 글자다. 토요일 파랑, 일요일·공휴일 빨강, 원격근무는 indigo 점. 색은 `globals.css`의 `--wt-*` 변수에만 둔다.

### Motion

움직임은 짧고 조용하게, 상태가 바뀌었다는 것만 알린다.

- **Hover·색 변화:** 100ms linear (버튼, 입력칸, 옵션).
- **Press:** 97%로 작아지며 1px 내려앉음.
- **메뉴·팝업 등장:** `animate-pop-in`, 150ms ease-out, 4px 위에서 내려오며 나타남.
- **모달 등장:** `animate-dialog-in`, 180ms, 96%에서 커지며 나타남.
- **로딩:** 버튼 안에 도는 아이콘 + "처리 중...".
- **움직임 줄이기:** `prefers-reduced-motion`이면 등장·회전·스피너를 끈다.

## Do's and Don'ts

### Do:
- **Do** 상태 표시는 Badge의 6톤 안에서 고른다(The 도장 Rule).
- **Do** 2순위 행동은 tint 버튼으로 둔다. 진한 파랑 채움은 화면당 하나.
- **Do** 버튼·칩·세그먼트 선택 항목에 눌림 반응(작아지며 내려앉음)을 준다.
- **Do** 문구는 해요체로, 오류는 무엇을 하면 되는지까지 말한다.
- **Do** 글자색은 흰 바탕 4.5:1 이상(600~700단계), 다크는 300~400단계로 짝을 맞춘다.
- **Do** 로딩·빈 데이터·오류·성공 상태를 구분해 보여 준다(SkeletonRows, LoadError, 토스트).
- **Do** 누를 수 있는 것은 손가락 커서, 잠긴 것은 금지 커서(전역 규칙).
- **Do** 새 메뉴·팝업에는 `animate-pop-in`, 새 모달 창에는 `animate-dialog-in`을 붙인다.

### Don't:
- **Don't** 일반 정보 패널에 그림자를 넣지 않는다.
- **Don't** 흰 바탕 글자에 blue-500·orange-500·gray-400 같은 옅은 색을 쓰지 않는다.
- **Don't** 화면마다 새 색 조합(bg-purple-50 등)을 만들지 않는다.
- **Don't** 카드 안에 테두리 카드를 겹치지 않는다.
- **Don't** 한쪽 테두리만 색칠한 강조선을 쓰지 않는다.
- **Don't** PC나 모바일 한쪽에서만 할 수 있는 핵심 작업을 만들지 않는다.
