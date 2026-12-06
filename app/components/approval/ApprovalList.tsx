import ApprovalCard from './ApprovalCard'
import DateRangeFilter from './DateRangeFilter'
import { Palmtree, Laptop, Building2, Check } from 'lucide-react'
import OrgScopeSelect, { OrgScopeOption } from '../ui/OrgScopeSelect'
import SegmentedControl from '../ui/SegmentedControl'
import SkeletonRows from '../ui/SkeletonRows'
import LoadError from '../ui/LoadError'
import { PANEL_CLASS } from '../ui/Card'

interface ApprovalListProps {
  requests: any[]
  /** 목록 최초 조회 중이면 true. 이 동안은 "결재 요청이 없어요"가 아니라 스켈레톤을 보여준다. */
  loading?: boolean
  /** 목록 조회 실패. 빈 목록과 구분해 다시 시도를 보여 준다. */
  error?: boolean
  onRetry?: () => void
  userId: string
  filterStatus: string
  filterType: string
  dateRangeStart: string
  dateRangeEnd: string
  onFilterStatusChange: (value: string) => void
  onFilterTypeChange: (value: string) => void
  onDateRangeChange: (start: string, end: string) => void
  onCardClick: (req: any) => void
  /** 부서 필터 — 옵션이 없으면(부장 이하) 필터 없이 항상 자기 부서 범위로 고정되므로 렌더링하지 않는다. */
  scopeOptions?: OrgScopeOption[]
  selectedScope?: OrgScopeOption | null
  onScopeChange?: (opt: OrgScopeOption) => void
  /** 팀 배지에 부서명을 함께 보여줄지 (필터가 전체/부문 단위일 때) */
  showDepartment?: boolean
  /** department_id → 부서명 */
  departmentNames?: Record<string, string>
}

export default function ApprovalList({
  requests,
  loading = false,
  error = false,
  onRetry,
  userId,
  filterStatus,
  filterType,
  dateRangeStart,
  dateRangeEnd,
  onFilterStatusChange,
  onFilterTypeChange,
  onDateRangeChange,
  onCardClick,
  scopeOptions = [],
  selectedScope = null,
  onScopeChange,
  showDepartment = false,
  departmentNames = {},
}: ApprovalListProps) {
  // 내가 지금 처리해야 하는 건: 나에게 온 대기 요청과 취소 요청
  const isMyTurn = (r: any) =>
    r.approver_id === userId && (r.status === 'pending' || (r.status === 'approved' && r.cancel_requested))
  const myTurnCount = requests.filter(isMyTurn).length

  const filteredRequests = requests
    .filter((r) => {
      const statusMatch =
        filterStatus === 'all'
          ? true
          : filterStatus === 'todo'
            ? isMyTurn(r)
            : filterStatus === 'mine'
              ? r.requester_id === userId
              : filterStatus === 'pending'
                ? r.status === 'pending'
                : filterStatus === 'completed'
                  ? ['approved', 'rejected', 'cancelled'].includes(r.status)
                  : true
      const typeMatch = filterType === 'all' || r.type === filterType
      return statusMatch && typeMatch
    })
    // 내 차례인 건을 맨 위로 올린다(나머지는 최신순 그대로)
    .sort((a, b) => Number(isMyTurn(b)) - Number(isMyTurn(a)))

  return (
    <>
      {/* 부서 필터 + 기간 선택 — 같은 행에 나란히, 통일된 스타일로 */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-4">
        {scopeOptions.length > 0 && onScopeChange && (
          <OrgScopeSelect options={scopeOptions} value={selectedScope} onChange={onScopeChange} />
        )}
        <DateRangeFilter
          startDate={dateRangeStart}
          endDate={dateRangeEnd}
          onApply={onDateRangeChange}
        />
      </div>

      {/* 상태 필터 */}
      <SegmentedControl
        fullWidth
        className="mb-2"
        value={filterStatus}
        onChange={onFilterStatusChange}
        options={[
          { value: 'all', label: '전체' },
          // 결재권자가 들어와 가장 먼저 찾는 것: 내가 처리할 건
          { value: 'todo', label: myTurnCount > 0 ? `내 차례 ${myTurnCount}` : '내 차례' },
          { value: 'mine', label: '내 요청' },
          { value: 'completed', label: '완료' },
        ]}
      />

      {/* 유형 필터 — 근무기록 근태 칩과 같은 켜짐 모양(옅은 바탕 + 같은 계열 테두리 + 체크) */}
      <div className="flex gap-1.5 mb-4 flex-wrap" role="group" aria-label="유형">
        {[
          { value: 'all', label: '전체', on: 'bg-gray-100 text-gray-900 ring-gray-400 dark:bg-zinc-700 dark:text-white dark:ring-zinc-500' },
          { value: 'vacation', label: '휴가', Icon: Palmtree, on: 'bg-orange-50 text-orange-800 ring-orange-300 dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-500/50' },
          { value: 'remote', label: '원격근무', Icon: Laptop, on: 'bg-blue-50 text-blue-800 ring-blue-300 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-500/50' },
          { value: 'holiday', label: '휴일근무', Icon: Building2, on: 'bg-red-50 text-red-800 ring-red-300 dark:bg-red-500/15 dark:text-red-200 dark:ring-red-500/50' },
        ].map(({ value, label, on, Icon }) => {
          const active = filterType === value
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => onFilterTypeChange(value)}
              className={`inline-flex min-h-8 items-center gap-1 px-3 rounded-full text-sm font-medium ring-1 ring-inset transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
                active
                  ? on
                  : 'bg-white text-gray-700 ring-gray-300 hover:bg-gray-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800'
              }`}
            >
              {active ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : Icon && <Icon size={14} strokeWidth={2} aria-hidden="true" />}
              {label}
            </button>
          )
        })}
      </div>

      {/* 카드 목록 */}
      <div className={`${PANEL_CLASS} p-4`}>
        {loading ? (
          <SkeletonRows rows={4} label="결재 목록" />
        ) : error ? (
          <LoadError message="결재 목록을 불러오지 못했어요." onRetry={onRetry} />
        ) : filteredRequests.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-zinc-400 text-center py-4 break-keep">
            {filterStatus === 'todo'
              ? '지금 처리할 결재가 없어요.'
              : '이 기간에 요청한 결재가 없어요. 대기 중인 요청은 기간과 상관없이 보여요.'}
          </p>
        ) : (
          filteredRequests.map((req) => (
            <ApprovalCard
              key={req.id}
              req={req}
              userId={userId}
              onClick={onCardClick}
              myTurn={isMyTurn(req)}
              showDepartment={showDepartment}
              departmentNames={departmentNames}
            />
          ))
        )}
      </div>
    </>
  )
}
