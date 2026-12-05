'use client'

import { useEffect, useState, type MouseEventHandler } from 'react'
import Link from 'next/link'
import dayjs from 'dayjs'
import { supabase } from '../../lib/supabase'
import SectionHeader from '../ui/SectionHeader'
import { PANEL_CLASS } from '../ui/Card'
import Button from '../ui/Button'

interface VacationStatusCardProps {
  userId: string
  /** 값이 바뀌면 사용 일수를 다시 불러온다 (휴가를 저장/취소한 직후 갱신용) */
  refreshKey?: unknown
  /** 마이페이지 링크를 누를 때 부른다. 근무기록 화면이 저장 안 한 입력을 지키려고 넘긴다. */
  onLinkClick?: MouseEventHandler<HTMLAnchorElement>
}

type Status = 'loading' | 'error' | 'ready'

/**
 * 올해 휴가 현황 카드 (마이페이지의 같은 카드와 같은 모양/계산).
 * 연차 1일, 반차 0.5일, 특휴/대휴 0일로 세고, 집계 기간은 4월 1일 ~ 다음 해 3월 31일이다.
 */
export default function VacationStatusCard({ userId, refreshKey, onLinkClick }: VacationStatusCardProps) {
  const [totalVacation, setTotalVacation] = useState(0)
  const [usedVacation, setUsedVacation] = useState(0)
  // 불러오는 중·실패를 "총 휴가 일수 없음"과 구분한다(예전에는 조회 실패도 미설정으로 보여 마이페이지로 보냈다)
  const [status, setStatus] = useState<Status>('loading')
  const [retryTick, setRetryTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const now = dayjs()
      const fiscalYearStart = now.month() >= 3 ? now.year() : now.year() - 1
      const [{ data: profile, error: profileError }, { data: vacations, error: vacationsError }] =
        await Promise.all([
          supabase.from('profiles').select('total_vacation').eq('id', userId).single(),
          supabase
            .from('vacations')
            .select('type')
            .eq('user_id', userId)
            .gte('date', `${fiscalYearStart}-04-01`)
            .lte('date', `${fiscalYearStart + 1}-03-31`),
        ])
      if (cancelled) return
      if (profileError || vacationsError) {
        setStatus('error')
        return
      }
      setTotalVacation(profile?.total_vacation || 0)
      setUsedVacation(
        (vacations || []).reduce((acc, v) => {
          if (v.type === 'annual') return acc + 1
          if (v.type === 'morning' || v.type === 'afternoon') return acc + 0.5
          return acc
        }, 0)
      )
      setStatus('ready')
    }
    load()
    return () => {
      cancelled = true
    }
  }, [userId, refreshKey, retryTick])

  if (status === 'loading') {
    return (
      <div className={`${PANEL_CLASS} p-4 mb-4`} aria-busy="true">
        <SectionHeader>올해 휴가 현황</SectionHeader>
        <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">불러오는 중…</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className={`${PANEL_CLASS} p-4 mb-4`}>
        <SectionHeader>올해 휴가 현황</SectionHeader>
        <div role="alert" className="mt-1 flex items-center justify-between gap-2 text-sm text-red-700 dark:text-red-300">
          <span className="break-keep">휴가 현황을 불러오지 못했어요.</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setStatus('loading')
              setRetryTick((t) => t + 1)
            }}
            className="shrink-0"
          >
            다시 시도
          </Button>
        </div>
      </div>
    )
  }

  const remaining = totalVacation - usedVacation
  const NEUTRAL = 'text-gray-500 dark:text-zinc-400'

  // 총 휴가 일수가 없으면 총·잔여는 비교할 값이 없다. "—" 칸 셋 대신 사용 일수와 이유만 한 덩어리로 줄인다.
  if (totalVacation === 0) {
    return (
      <div className={`${PANEL_CLASS} p-4 mb-4`}>
        <SectionHeader
          action={
            <span className="text-sm tabular-nums text-gray-700 dark:text-zinc-300">
              사용 <span className="font-semibold text-gray-900 dark:text-white">{usedVacation}일</span>
            </span>
          }
        >
          올해 휴가 현황
        </SectionHeader>
        {/* 총 휴가 일수는 본인이 마이페이지에서 입력한다. 누가 어디서 정하는지 바로 갈 수 있게 둔다. */}
        <p className="mt-1 text-xs break-keep text-gray-600 dark:text-zinc-400">
          총 휴가 일수가 아직 없어 잔여는 계산하지 않아요.{' '}
          <Link
            href="/mypage"
            onClick={onLinkClick}
            className="inline-flex min-h-6 items-center font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            마이페이지에서 입력하기
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className={`${PANEL_CLASS} p-4 mb-4`}>
      <SectionHeader className="mb-3">올해 휴가 현황</SectionHeader>
      <div className="grid grid-cols-3 divide-x divide-gray-100 dark:divide-zinc-700 mb-4">
        <div className="text-center">
          <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">총 휴가</p>
          <p className="text-lg font-semibold tabular-nums dark:text-white">{totalVacation}일</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">사용</p>
          <p
            className={`text-lg font-semibold tabular-nums ${
              usedVacation > 0 ? 'text-orange-700 dark:text-orange-300' : NEUTRAL
            }`}
          >
            {usedVacation}일
          </p>
        </div>
        <div className="text-center">
          <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">잔여</p>
          {/* 잔여가 음수면 초과 사용이라 경고색, 0은 중립색 */}
          <p
            className={`text-lg font-semibold tabular-nums ${
              remaining === 0
                ? NEUTRAL
                : remaining < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-gray-900 dark:text-white'
            }`}
          >
            {remaining}일
          </p>
        </div>
      </div>
      {/* 잔여는 상태 값이라 행동·선택 전용인 보라 대신 중립색으로 칠한다 */}
      <div className="w-full bg-gray-100 dark:bg-zinc-700 rounded-full h-2">
        <div
          className="bg-gray-700 dark:bg-zinc-300 h-2 rounded-full transition-all"
          style={{ width: `${Math.max(0, (remaining / totalVacation) * 100)}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-500 dark:text-zinc-400 mt-1">
        <span>0일</span>
        <span>{totalVacation}일</span>
      </div>
    </div>
  )
}
