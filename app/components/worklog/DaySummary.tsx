import { formatHours } from '../../lib/workTime'
import { categoryLabel } from '../../lib/labels'
import type { MatterEntry } from './WorkMattersEditor'

interface DaySummaryProps {
  startTime: string
  endTime: string
  isNextDay: boolean
  breakMinutes: string
  totalHours: number
  matters: MatterEntry[]
  memo: string
}

/**
 * 저장된 하루 기록을 읽기 전용으로 보여준다.
 * 저장된 값을 비활성 입력칸으로 보여주면 "고장 난 폼"처럼 보여서, 완료된 기록은 요약으로 보여주고
 * 고칠 때만 수정 버튼으로 폼을 연다.
 */
export default function DaySummary({
  startTime,
  endTime,
  isNextDay,
  breakMinutes,
  totalHours,
  matters,
  memo,
}: DaySummaryProps) {
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-3 gap-3">
        <div>
          <dt className="text-xs text-gray-600 dark:text-zinc-400">출근</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums dark:text-white">{startTime}</dd>
        </div>
        <div>
          <dt className="text-xs text-gray-600 dark:text-zinc-400">퇴근</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums dark:text-white">
            {endTime}
            {isNextDay && (
              <span className="ml-1.5 align-middle text-xs font-medium text-brand-700 dark:text-brand-400">
                익일
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-600 dark:text-zinc-400">근무</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums dark:text-white">
            {formatHours(totalHours)}
          </dd>
          <dd className="text-xs text-gray-600 dark:text-zinc-400">휴게 {breakMinutes}분</dd>
        </div>
      </dl>

      <div>
        <p className="text-xs text-gray-600 dark:text-zinc-400">안건별 공수</p>
        <ul className="mt-1.5 divide-y divide-gray-100 dark:divide-zinc-700">
          {matters.map((m) => {
            const detail =
              m.category === '청구안건'
                ? [m.matter.place, m.matter.division, m.matter.content, m.matter.costCode]
                    .filter(Boolean)
                    .join(' · ')
                : ''
            return (
              <li key={m.key} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="dark:text-zinc-200">
                    {categoryLabel(m.category)}
                  </span>
                  {detail && (
                    <span className="block line-clamp-2 break-words text-xs text-gray-600 dark:text-zinc-400">
                      {detail}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-medium tabular-nums dark:text-zinc-200">
                  {formatHours(parseFloat(m.hours) || 0)}
                </span>
              </li>
            )
          })}
        </ul>
      </div>

      {memo && (
        <div>
          <p className="text-xs text-gray-600 dark:text-zinc-400">메모</p>
          <p className="mt-1 text-sm whitespace-pre-wrap break-words dark:text-zinc-200">{memo}</p>
        </div>
      )}
    </div>
  )
}
