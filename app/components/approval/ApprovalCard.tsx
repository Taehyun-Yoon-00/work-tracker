import dayjs from 'dayjs'
import Badge from '../ui/Badge'
import { approvalDatesLabel, approvalStatusLabel, approvalTypeLabel } from '../../lib/approvalLabels'

interface ApprovalCardProps {
  req: any
  userId: string
  onClick: (req: any) => void
  /** 내가 지금 처리해야 하는 건이면 true — 배지로 표시한다 */
  myTurn?: boolean
  /** 필터가 "전체/부문" 단위일 때 true — 팀 배지에 부서명을 함께 표시한다 (예: 'xxx부/xxx팀'). */
  showDepartment?: boolean
  /** department_id → 부서명 */
  departmentNames?: Record<string, string>
}

export default function ApprovalCard({
  req,
  userId,
  onClick,
  myTurn = false,
  showDepartment = false,
  departmentNames = {},
}: ApprovalCardProps) {
  const isRequester = req.requester_id === userId
  const status = approvalStatusLabel(req.status)
  const type = approvalTypeLabel(req.type)
  // 팀 배지는 기본적으로 팀 이름만 보여주고, 부문 이상 단위로 보고 있을 때만 '부서명/팀명'으로 바꾼다.
  const teamDeptName = req.teams?.department_id ? departmentNames[req.teams.department_id] : undefined
  const teamBadgeText =
    showDepartment && teamDeptName ? `${teamDeptName}/${req.teams?.name}` : req.teams?.name
  const requesterName = req.requester?.name || req.requester?.email?.split('@')[0]

  return (
    // 키보드(Tab·Enter)로도 열 수 있게 버튼으로 둔다(예전 div onClick은 Tab으로 갈 수 없었다)
    <button
      type="button"
      onClick={() => onClick(req)}
      className="block w-full text-left py-3 px-2 -mx-2 rounded-lg border-b border-gray-100 dark:border-zinc-700 last:border-0 hover:bg-gray-50 dark:hover:bg-zinc-700/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500"
    >
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            <span className="text-sm font-semibold text-gray-900 dark:text-zinc-100">{requesterName}</span>
            <Badge colorClassName={type.colorClassName}>{type.text}</Badge>
            {myTurn && <Badge tone="info">내 결재 차례</Badge>}
            {req.teams?.name ? (
              <Badge tone="neutral">{teamBadgeText}</Badge>
            ) : req.departments?.name ? (
              <Badge tone="neutral">{req.departments.name}</Badge>
            ) : (
              req.divisions?.name && <Badge tone="neutral">{req.divisions.name}</Badge>
            )}
            {isRequester && <Badge tone="neutral">내 요청</Badge>}
            {req.status === 'approved' && req.cancel_requested && <Badge tone="warning">취소 요청됨</Badge>}
          </div>
          {/* 날짜를 가장 먼저, 진하게 — 결재권자가 가장 먼저 보는 정보 */}
          <p className="text-sm text-gray-800 dark:text-zinc-200">{approvalDatesLabel(req.dates, req.date)}</p>
          <p className="text-xs text-gray-500 dark:text-zinc-400">
            결재권자 {req.approver?.name || req.approver?.email?.split('@')[0]}
            {req.memo && ` · 사유: ${req.memo}`}
          </p>
          {req.status === 'approved' && req.approved_at && (
            <p className="text-xs text-green-700 dark:text-green-400 mt-0.5">
              {dayjs(req.approved_at).format('M월 D일 HH:mm')} 승인
            </p>
          )}
          {req.status === 'rejected' && req.rejected_at && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">
              {dayjs(req.rejected_at).format('M월 D일 HH:mm')} 반려
            </p>
          )}
        </div>
        <Badge tone={status.tone} className="shrink-0">
          {status.text}
        </Badge>
      </div>
    </button>
  )
}
