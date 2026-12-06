import { useId } from 'react'
import dayjs from 'dayjs'
import { useDialogA11y } from '../ui/useDialogA11y'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import { X } from 'lucide-react'
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../ui/field'
import { approvalTypeLabel } from '../../lib/approvalLabels'
import 'dayjs/locale/ko'

function vacationTypeLabel(type: string) {
  if (type === 'annual') return '연차'
  if (type === 'morning') return '오전반차'
  if (type === 'afternoon') return '오후반차'
  if (type === 'special') return '특휴/대휴'
  return type
}

interface ApprovalDetailModalProps {
  selectedRequest: any
  user: any
  ccInput: string
  ccList: string[]
  existingCcList: string[]
  ccSuggestions: string[]
  showCcSuggestions: boolean
  onCcInputChange: (val: string) => void
  onAddCcEmail: (email: string) => void
  onRemoveCc: (email: string) => void
  onRemoveExistingCc: (email: string) => void
  onApprove: (requestId: string, status: string) => void
  onEdit: (req: any) => void
  onCancel: (requestId: string) => void
  onRequestCancelApproval: (requestId: string) => void
  onResolveCancelRequest: (requestId: string, approve: boolean) => void
  onClose: () => void
  /** 승인·반려 처리 중이면 버튼을 잠근다(두 번 눌러 메일이 두 번 나가지 않게) */
  busy?: boolean
}

export default function ApprovalDetailModal({
  selectedRequest,
  user,
  ccInput,
  ccList,
  existingCcList,
  ccSuggestions,
  showCcSuggestions,
  onCcInputChange,
  onAddCcEmail,
  onRemoveCc,
  onRemoveExistingCc,
  onApprove,
  onEdit,
  onCancel,
  onRequestCancelApproval,
  onResolveCancelRequest,
  onClose,
  busy = false,
}: ApprovalDetailModalProps) {
  const type = approvalTypeLabel(selectedRequest.type)
  const ccInputId = useId()
  const isApprover = selectedRequest.approver_id === user?.id
  const isRequester = selectedRequest.requester_id === user?.id
  const canEditOrCancel = isRequester && selectedRequest.status === 'pending'
  const cancelRequested = !!selectedRequest.cancel_requested
  const dialogRef = useDialogA11y(true, onClose)
  const titleId = useId()

  return (
    <div className="fixed inset-0 bg-gray-950/70 backdrop-blur-[6px] z-50 flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-white dark:bg-zinc-800 rounded-xl shadow-xl animate-dialog-in p-6 w-full max-w-sm max-h-[90dvh] overflow-y-auto outline-none"
      >
        {/* 제목은 보는 사람의 역할에 맞춘다. 닫기는 다른 창처럼 머리의 X로 둔다. */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <h2 id={titleId} className="text-lg font-semibold text-gray-900 dark:text-white">
            {isApprover && (selectedRequest.status === 'pending' || cancelRequested)
              ? '결재 처리'
              : isRequester
                ? '내 요청'
                : '결재 요청 상세'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="relative -mr-2 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-zinc-400 dark:hover:bg-zinc-700"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="mb-4 text-sm text-gray-600 dark:text-zinc-300 space-y-2">
          <p>
            <span className="font-medium">신청자:</span>{' '}
            {selectedRequest.requester?.name || selectedRequest.requester?.email?.split('@')[0]}
          </p>
          <p>
            <span className="font-medium">유형:</span>{' '}
            <Badge colorClassName={type.colorClassName}>{type.text}</Badge>
          </p>
          <div>
            <span className="font-medium">날짜:</span>
            <ul className="mt-2 space-y-1">
              {selectedRequest.date_entries?.map((entry: any, i: number) => (
                <li key={i} className="text-xs">
                  {dayjs(entry.date).locale('ko').format('M월 D일 (ddd)')}
                  {selectedRequest.type === 'vacation' && (
                    <span className="ml-1 text-orange-700 dark:text-orange-300">
                      ({vacationTypeLabel(entry.vacationType)})
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
          {selectedRequest.memo && (
            <p>
              <span className="font-medium">
                {selectedRequest.type === 'holiday' ? '출근 사유:' : '사유:'}
              </span>{' '}
              {selectedRequest.memo}
            </p>
          )}
          {selectedRequest.status === 'approved' && selectedRequest.approved_at && (
            <p className="text-green-700 dark:text-green-400 text-xs">
              {dayjs(selectedRequest.approved_at).format('M월 D일 HH:mm')} 승인
            </p>
          )}
          {selectedRequest.status === 'rejected' && selectedRequest.rejected_at && (
            <p className="text-red-600 dark:text-red-400 text-xs">
              {dayjs(selectedRequest.rejected_at).format('M월 D일 HH:mm')} 반려
            </p>
          )}
          {selectedRequest.status === 'cancelled' && (
            <p className="text-gray-500 dark:text-zinc-400 text-xs">요청자가 취소한 요청이에요.</p>
          )}
          {selectedRequest.status === 'approved' && cancelRequested && (
            <p className="text-orange-700 dark:text-orange-300 text-xs">
              {isRequester
                ? '승인 취소를 요청했어요. 결재권자의 처리를 기다리고 있어요.'
                : '요청자가 이미 승인된 건에 대해 취소를 요청했어요.'}
            </p>
          )}

          {/* CC 입력 (결재권자 + pending 상태일 때만) */}
          {isApprover && selectedRequest.status === 'pending' && (
            <div className="mt-3">
              <label htmlFor={ccInputId} className={`block mb-1 ${FIELD_LABEL_CLASS}`}>
                참조 (CC)
                <span className="ml-1 font-normal text-gray-500 dark:text-zinc-400">(선택)</span>
              </label>
              <div className="relative">
                <div className="flex gap-1">
                  <input
                    id={ccInputId}
                    type="email"
                    value={ccInput}
                    onChange={(e) => onCcInputChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault()
                        onAddCcEmail(ccInput)
                      }
                    }}
                    placeholder="이메일 입력 후 Enter"
                    className={`flex-1 min-w-0 ${FIELD_CLASS}`}
                  />
                  <Button size="sm" variant="secondary" onClick={() => onAddCcEmail(ccInput)}>
                    추가
                  </Button>
                </div>
                {showCcSuggestions && (
                  <div className="absolute top-full left-0 right-0 bg-white dark:bg-zinc-700 border dark:border-zinc-600 rounded-lg shadow-lg animate-pop-in z-10 mt-1">
                    {ccSuggestions.map((email) => (
                      <button
                        key={email}
                        onClick={() => onAddCcEmail(email)}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-gray-50 dark:hover:bg-zinc-600 dark:text-zinc-200"
                      >
                        {email}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {ccList.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {ccList.map((email) => (
                    <Badge key={email} tone="info" className="flex items-center gap-1 py-1">
                      {email}
                      <button
                        onClick={() => onRemoveCc(email)}
                        aria-label={`${email} 참조 삭제`}
                        className="text-brand-700 dark:text-brand-300 hover:text-brand-900"
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
              {existingCcList.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">이전 CC</p>
                  <div className="flex flex-wrap gap-1">
                    {existingCcList.map((email: string) => (
                      <Badge key={email} tone="neutral" className="flex items-center gap-1 py-1">
                        {email}
                        <button
                          onClick={() => onRemoveExistingCc(email)}
                          aria-label={`${email} 이전 참조 삭제`}
                          className="text-gray-500 hover:text-red-700 ml-0.5"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 주 행동 하나만 채움 버튼으로 두고, 되돌리기 어려운 쪽은 옅은 위험 버튼으로 둔다 */}
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            {canEditOrCancel && (
              <>
                <Button className="flex-1" onClick={() => onEdit(selectedRequest)}>
                  수정
                </Button>
                <Button variant="danger-tint" className="flex-1" onClick={() => onCancel(selectedRequest.id)}>
                  요청 취소
                </Button>
              </>
            )}

            {/* 요청자: 이미 승인된 건에 대한 취소 요청 */}
            {isRequester && selectedRequest.status === 'approved' && !cancelRequested && (
              <Button
                variant="danger-tint"
                className="flex-1"
                onClick={() => onRequestCancelApproval(selectedRequest.id)}
              >
                승인 취소 요청
              </Button>
            )}

            {isApprover && (
              <>
                {selectedRequest.status === 'pending' && (
                  <>
                    <Button
                      className="flex-1"
                      disabled={busy}
                      onClick={() => onApprove(selectedRequest.id, 'approved')}
                    >
                      {busy ? '처리 중...' : '승인'}
                    </Button>
                    <Button
                      variant="danger-tint"
                      className="flex-1"
                      disabled={busy}
                      onClick={() => onApprove(selectedRequest.id, 'rejected')}
                    >
                      반려
                    </Button>
                  </>
                )}
                {/* 승인 취소는 요청자가 취소를 요청했을 때만 보인다(예전에는 이유 없이 비활성 버튼으로 보였다) */}
                {selectedRequest.status === 'approved' && cancelRequested && (
                  <Button
                    variant="danger-tint"
                    className="flex-1"
                    disabled={busy}
                    onClick={() => onResolveCancelRequest(selectedRequest.id, true)}
                  >
                    취소 요청 승인
                  </Button>
                )}
                {selectedRequest.status === 'rejected' && (
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={busy}
                    onClick={() => onApprove(selectedRequest.id, 'pending')}
                  >
                    반려 취소
                  </Button>
                )}
              </>
            )}
          </div>

          {/* 결재권자: 취소 요청이 들어온 경우 거절 옵션 제공 */}
          {isApprover && selectedRequest.status === 'approved' && cancelRequested && (
            <Button
              variant="ghost"
              size="sm"
              fullWidth
              className="py-1"
              onClick={() => onResolveCancelRequest(selectedRequest.id, false)}
            >
              취소 요청 거절하기
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
