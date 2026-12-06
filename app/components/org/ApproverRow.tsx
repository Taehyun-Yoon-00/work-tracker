import { X } from 'lucide-react'

interface ApproverRowProps {
  name: string
  /** 이름 옆 부가 설명 (예: "부문장(자동)") — 자동 결재권자 표시에 쓴다. */
  meta?: string
  /** 위임된 결재 범위 (예: ['휴가', '원격', '휴일']) */
  scopes?: string[]
  onRemove?: () => void
}

/**
 * 결재권자 한 명을 "이름 · 위임 범위" 한 줄로 표시한다.
 * 사람 자체를 색이 있는 큰 Pill로 표현하지 않고, 목록의 다른 인원 표시(팀원 등)와 같은 톤으로 맞춘다.
 */
export default function ApproverRow({ name, meta, scopes, onRemove }: ApproverRowProps) {
  const scopeText = scopes?.filter(Boolean).join(' · ')
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
        <span className="text-sm text-gray-700 dark:text-zinc-200">{name}</span>
        {meta && <span className="text-xs text-gray-500 dark:text-zinc-400">{meta}</span>}
        {scopeText && <span className="text-xs text-gray-500 dark:text-zinc-400">{scopeText}</span>}
      </div>
      {onRemove && (
        // 아이콘만 있는 버튼이라 누구의 위임을 해제하는지 이름으로 알린다. 보이는 크기는 작게 두고 누르는 영역만 넓힌다.
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${name} 권한 위임 해제`}
          title="권한 위임 해제"
          className="relative shrink-0 inline-flex size-6 items-center justify-center rounded text-gray-500 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-300 before:absolute before:-inset-2.5 before:content-['']"
        >
          <X size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
