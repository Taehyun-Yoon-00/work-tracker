'use client'

import { useState, type ReactNode } from 'react'
import Badge, { type BadgeTone } from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import LoadError from '../../components/ui/LoadError'
import SectionHeader from '../../components/ui/SectionHeader'
import SegmentedControl from '../../components/ui/SegmentedControl'
import SkeletonRows from '../../components/ui/SkeletonRows'
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../../components/ui/field'

const VARIANTS = ['primary', 'tint', 'secondary', 'ghost', 'danger', 'danger-tint', 'success', 'warning', 'pending'] as const
const TONES: BadgeTone[] = ['neutral', 'info', 'pending', 'success', 'warning', 'danger']
const TONE_LABEL: Record<BadgeTone, string> = {
  neutral: '임시저장',
  info: '요청',
  pending: '대기',
  success: '승인',
  warning: '휴가',
  danger: '반려',
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="w-24 shrink-0 text-[11px] text-gray-500 dark:text-zinc-400">{label}</span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

/** 라이트·다크 중 한 테마로 모든 공통 컴포넌트를 그린다. */
function Board({ theme }: { theme: 'light' | 'dark' }) {
  const [seg, setSeg] = useState<'all' | 'team'>('all')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const id = (name: string) => `${theme}-${name}`

  return (
    <div className={theme === 'dark' ? 'dark' : ''}>
      <div className="space-y-4 rounded-xl bg-gray-50 p-4 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold dark:text-white">{theme === 'dark' ? '다크' : '라이트'}</h2>

        <Card>
          <SectionHeader className="mb-3">버튼</SectionHeader>
          <div className="space-y-3">
            {VARIANTS.map((v) => (
              <Row key={v} label={v}>
                <Button variant={v}>저장</Button>
                <Button variant={v} size="sm">
                  + 안건 추가
                </Button>
                <Button variant={v} disabled>
                  비활성
                </Button>
              </Row>
            ))}
            <Row label="loading">
              <Button loading>저장</Button>
              <Button fullWidth>전체 폭 저장</Button>
            </Row>
          </div>
        </Card>

        <Card>
          <SectionHeader className="mb-3">입력칸</SectionHeader>
          <div className="space-y-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={id('name')} className={FIELD_LABEL_CLASS}>
                부문 이름
              </label>
              <input id={id('name')} className={FIELD_CLASS} placeholder="이름 입력" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor={id('start')} className={FIELD_LABEL_CLASS}>
                  출근
                </label>
                <select id={id('start')} className={FIELD_CLASS} defaultValue="09">
                  <option value="09">09:00</option>
                  <option value="10">10:00</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={id('break')} className={FIELD_LABEL_CLASS}>
                  휴게시간 (분)
                </label>
                <input id={id('break')} className={`${FIELD_CLASS} text-right`} defaultValue="60" />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={id('err')} className={FIELD_LABEL_CLASS}>
                오류 상태
              </label>
              <input
                id={id('err')}
                className={FIELD_CLASS}
                defaultValue="25:00"
                aria-invalid="true"
                aria-describedby={id('err-msg')}
              />
              <p id={id('err-msg')} className="text-xs text-red-600 dark:text-red-400">
                퇴근 시각은 출근보다 늦어야 해요.
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={id('dis')} className={FIELD_LABEL_CLASS}>
                비활성
              </label>
              <input id={id('dis')} className={FIELD_CLASS} defaultValue="휴가일에는 입력할 수 없어요" disabled />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={id('memo')} className={FIELD_LABEL_CLASS}>
                메모
              </label>
              <textarea id={id('memo')} className={FIELD_CLASS} rows={2} placeholder="메모 입력" />
            </div>
          </div>
        </Card>

        <Card>
          <SectionHeader className="mb-3">배지 · 토글</SectionHeader>
          <div className="space-y-3">
            <Row label="badge">
              {TONES.map((t) => (
                <Badge key={t} tone={t}>
                  {TONE_LABEL[t]}
                </Badge>
              ))}
              <Badge colorClassName="bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">원격근무</Badge>
            </Row>
            <Row label="segmented">
              <SegmentedControl
                options={[
                  { value: 'all', label: '부서 전체' },
                  { value: 'team', label: '내 팀만' },
                ]}
                value={seg}
                onChange={setSeg}
              />
            </Row>
          </div>
        </Card>

        <Card>
          <SectionHeader size="base" className="mb-3" action={<Button variant="tint" size="sm">전체 보기</Button>}>
            카드 · 섹션 제목
          </SectionHeader>
          <div className="grid grid-cols-3 divide-x divide-gray-100 text-center dark:divide-zinc-700">
            {[
              ['총 휴가', '15일'],
              ['사용', '3.5일'],
              ['잔여', '11.5일'],
            ].map(([k, v]) => (
              <div key={k}>
                <p className="text-xs text-gray-500 dark:text-zinc-400">{k}</p>
                <p className="text-xl font-semibold dark:text-white">{v}</p>
              </div>
            ))}
          </div>
        </Card>
        <Card surface="elevated" padding="p-3">
          <p className="text-sm dark:text-zinc-200">elevated 카드 (드롭다운처럼 떠 있는 경우만)</p>
        </Card>

        <Card>
          <SectionHeader className="mb-3">상태</SectionHeader>
          <div className="space-y-3">
            <LoadError onRetry={() => {}} />
            <SkeletonRows rows={3} label={`${theme} 견본 목록`} />
            <p className="py-6 text-center text-sm text-gray-500 dark:text-zinc-400">이번 달 기록이 아직 없어요.</p>
            <Button variant="danger-tint" size="sm" onClick={() => setConfirmOpen(true)}>
              확인창 열기
            </Button>
          </div>
        </Card>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        title="'기술부문' 부문을 삭제할까요?"
        description="하위 부서와 팀이 모두 함께 삭제돼요."
        confirmLabel="삭제"
        tone="danger"
        onConfirm={() => setConfirmOpen(false)}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}

export default function Showcase() {
  return (
    <div className="min-h-screen bg-white p-2 sm:p-4 dark:bg-zinc-900">
      <h1 className="mb-4 text-2xl font-semibold tracking-tight dark:text-white">UI 견본</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <Board theme="light" />
        <Board theme="dark" />
      </div>
    </div>
  )
}
