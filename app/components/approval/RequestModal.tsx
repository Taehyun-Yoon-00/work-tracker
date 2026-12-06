import { useId } from 'react'
import dayjs from 'dayjs'
import DatePicker from 'react-multi-date-picker'
import { X, Check, Palmtree, Laptop, Building2 } from 'lucide-react'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import { useDialogA11y } from '../ui/useDialogA11y'
import { weekendClassName } from '@/app/lib/dates'
import { koCalendarProps } from '@/app/lib/koDatePicker'
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../ui/field'
import { approvalTypeLabel as typeLabel } from '../../lib/approvalLabels'

interface DateGroup {
  dates: string[]
  vacationType: string
}

interface MySource {
  key: string
  label: string
  teamId: string | null
  departmentId: string
  divisionId?: string
}

interface RequestModalProps {
  step: number
  requestType: string
  isEditing?: boolean
  dateGroups: DateGroup[]
  selectedSourceKey: string
  selectedApprover: string
  mySources: MySource[]
  approvers: any[]
  memo: string
  ccInput: string
  ccList: string[]
  ccSuggestions: string[]
  showCcSuggestions: boolean
  loading: boolean
  message: string
  onSelectType: (type: string) => void
  onBack: () => void
  onSourceChange: (sourceKey: string) => void
  onApproverChange: (approverId: string) => void
  onAddDateGroup: () => void
  onRemoveDateGroup: (index: number) => void
  onDateGroupChange: (index: number, dates: string[]) => void
  onVacationTypeChange: (index: number, vacationType: string) => void
  onMemoChange: (value: string) => void
  onCcInputChange: (val: string) => void
  onAddCcEmail: (email: string) => void
  onRemoveCc: (email: string) => void
  onSubmit: () => void
  onClose: () => void
  /** 참조 이메일 형식 오류 */
  ccError?: string
}

export default function RequestModal({
  step,
  requestType,
  isEditing = false,
  dateGroups,
  selectedSourceKey,
  selectedApprover,
  mySources,
  approvers,
  memo,
  ccInput,
  ccList,
  ccSuggestions,
  showCcSuggestions,
  loading,
  message,
  onSelectType,
  onBack,
  onSourceChange,
  onApproverChange,
  onAddDateGroup,
  onRemoveDateGroup,
  onDateGroupChange,
  onVacationTypeChange,
  onMemoChange,
  onCcInputChange,
  onAddCcEmail,
  onRemoveCc,
  onSubmit,
  onClose,
  ccError = '',
}: RequestModalProps) {
  // 소속이 없으면 결재권자를 고를 수 없어 요청할 수 없다. 끝까지 채운 뒤에 막지 않고 처음부터 이유를 알린다.
  const noSource = mySources.length === 0
  const currentTypeLabel = typeLabel(requestType)
  const dialogRef = useDialogA11y(true, onClose)
  const titleId = useId()
  // 레이블과 입력칸을 이어 화면 낭독기가 칸 이름을 읽게 한다
  const fieldId = useId()
  const sourceId = `${fieldId}-source`
  const approverId = `${fieldId}-approver`
  const datesLabelId = `${fieldId}-dates`
  const memoId = `${fieldId}-memo`
  const ccId = `${fieldId}-cc`

  return (
    <div
      className={`fixed inset-0 bg-gray-950/70 backdrop-blur-[6px] z-50 flex justify-center p-2 sm:p-2 ${
        step === 1 ? 'items-center' : 'items-start'
      }`}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-white dark:bg-zinc-800 rounded-xl shadow-xl animate-dialog-in w-full max-w-md max-h-[90dvh] flex flex-col outline-none"
      >
        <div className="flex justify-between items-center p-4 sm:p-6 pb-3 border-b dark:border-zinc-700">
          {/* 페이지 h1(결재) 바로 아래 단계라 h2로 둔다 */}
          <h2 id={titleId} className="font-semibold dark:text-white">
            {isEditing ? '결재 요청 수정' : '결재 요청'}
          </h2>
          {/* 아이콘만 있는 닫기 버튼이라 이름을 붙이고, 누르기 쉽게 44px로 둔다 */}
          <button
            onClick={onClose}
            aria-label="닫기"
            className="-mr-2 w-11 h-11 flex items-center justify-center rounded-lg text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-700"
          >
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 sm:p-6">
          {/* 두 단계 모두에서 보이게 맨 위에 둔다(근무기록에서 바로 2단계로 들어오는 경우도 있다) */}
          {noSource && (
            <p role="alert" className="mb-3 rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-800 dark:bg-orange-500/10 dark:text-orange-200">
              아직 소속이 없어 결재권자를 고를 수 없어요. 조직 관리자에게 소속 배정을 요청해 주세요.
            </p>
          )}
          {/* Step 1: 유형 선택 */}
          {step === 1 && (
            <div>
              <p className="text-sm text-gray-500 dark:text-zinc-400 mb-3">
                요청 유형을 골라 주세요
              </p>

              <div className="flex flex-col gap-2">
                {[
                  { type: 'vacation', label: '휴가', desc: '연차·반차·특휴/대휴를 결재받아요.', Icon: Palmtree, hover: 'hover:ring-orange-300' },
                  { type: 'remote', label: '원격근무', desc: '사무실 밖에서 일하는 날을 결재받아요.', Icon: Laptop, hover: 'hover:ring-blue-300' },
                  { type: 'holiday', label: '휴일근무', desc: '주말·공휴일에 출근하는 날을 결재받아요. 출근 사유가 필요해요.', Icon: Building2, hover: 'hover:ring-red-300' },
                ].map(({ type, label, desc, Icon, hover }) => (
                  <button
                    key={type}
                    onClick={() => onSelectType(type)}
                    className={`w-full rounded-lg bg-white px-4 py-3 text-left ring-1 ring-inset ring-gray-300 transition duration-100 ease-linear hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:bg-zinc-900 dark:ring-zinc-700 dark:hover:bg-zinc-800 ${hover}`}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-zinc-100">
                      <Icon size={16} strokeWidth={1.75} aria-hidden="true" /> {label}
                    </span>
                    <span className="mt-0.5 block text-xs text-gray-600 dark:text-zinc-400">{desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: 상세 입력 */}
          {step === 2 && (
            <div>
              {!isEditing && (
                // 닫기(X)와 헷갈리지 않게 무엇을 하는지 이름에 적는다. 근무기록에서 유형을 채워 들어온 경우에도 뜻이 같다.
                <button
                  onClick={onBack}
                  className="mb-3 inline-flex min-h-6 items-center text-xs text-gray-600 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                >
                  ← 요청 유형 바꾸기
                </button>
              )}

              {/* 선택된 유형 표시 */}
              <div className="mb-4">
                <Badge colorClassName={currentTypeLabel.colorClassName} className="font-medium">
                  {currentTypeLabel.text}
                </Badge>
              </div>

              {/* 내 소속 */}
              <div className="mb-3">
                {mySources.length <= 1 ? (
                  // 고를 것이 없으면 입력칸이 아니라 읽기 전용 값이다. 비활성 입력칸과 같은 모양으로 둔다.
                  <>
                    <p id={sourceId} className={FIELD_LABEL_CLASS}>
                      내 소속
                    </p>
                    <p
                      aria-labelledby={sourceId}
                      className="w-full rounded-lg px-3 py-2 mt-1 text-sm bg-gray-50 text-gray-700 ring-1 ring-inset ring-gray-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
                    >
                      {mySources[0]?.label || '소속된 부서/팀이 없어요'}
                    </p>
                  </>
                ) : (
                  <>
                    <label htmlFor={sourceId} className={FIELD_LABEL_CLASS}>
                      내 소속
                    </label>
                    <select
                      id={sourceId}
                      value={selectedSourceKey}
                      onChange={(e) => onSourceChange(e.target.value)}
                      className={`w-full mt-1 ${FIELD_CLASS}`}
                    >
                      <option value="">내 소속 선택</option>
                      {mySources.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              {/* 결재권자 선택 */}
              <div className="mb-4">
                <label htmlFor={approverId} className={FIELD_LABEL_CLASS}>
                  결재권자
                </label>
                <select
                  id={approverId}
                  value={selectedApprover}
                  onChange={(e) => onApproverChange(e.target.value)}
                  className={`w-full mt-1 ${FIELD_CLASS}`}
                >
                  <option value="">결재권자 선택</option>
                  {approvers.map((a) => (
                    <option key={a.user_id} value={a.user_id}>
                      {a.profiles?.name || a.profiles?.email?.split('@')[0]}
                    </option>
                  ))}
                </select>
                {selectedSourceKey && approvers.length === 0 && (
                  <p className="mt-1 text-sm text-orange-700 dark:text-orange-300">
                    이 소속에는 결재권자가 지정돼 있지 않아요. 조직 관리자에게 문의해 주세요.
                  </p>
                )}
              </div>

              {/* 날짜 선택 */}
              <div className="mb-4">
                <div className="flex justify-between items-center mb-2">
                  <span id={datesLabelId} className={FIELD_LABEL_CLASS}>
                    날짜
                  </span>
                  {/* 글자 버튼이라 보이는 크기는 작게 두고, 누르는 영역만 넓힌다 */}
                  <button
                    type="button"
                    onClick={onAddDateGroup}
                    className="relative inline-flex min-h-6 items-center text-sm font-medium text-brand-700 hover:underline underline-offset-2 dark:text-brand-300 before:absolute before:-inset-x-2 before:-inset-y-2.5 before:content-['']"
                  >
                    + 기간 추가
                  </button>
                </div>
                {dateGroups.length === 0 && (
                  <p className="text-xs text-gray-500 dark:text-zinc-400">
                    기간 추가 버튼을 눌러 날짜를 골라 주세요
                  </p>
                )}
                {dateGroups.map((group, index) => (
                  <div key={index} className="mb-4 p-3 bg-gray-50 dark:bg-zinc-700 rounded-lg">
                    {/* 날짜 묶음이 하나뿐이면 제목과 삭제를 숨긴다(지울 수 없는 유일한 묶음에 위험 행동을 보이지 않게) */}
                    {dateGroups.length > 1 && (
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs text-gray-600 dark:text-zinc-400">기간 {index + 1}</span>
                        <button
                          onClick={() => onRemoveDateGroup(index)}
                          className="inline-flex min-h-6 items-center text-xs text-red-600 dark:text-red-400"
                        >
                          기간 {index + 1} 삭제
                        </button>
                      </div>
                    )}
                    <DatePicker
                      {...koCalendarProps}
                      multiple
                      portal
                      portalTarget={document.body}
                      zIndex={9999}
                      // 값은 Date로 넘긴다(문자열이면 아래 표시 형식으로 해석돼 버린다)
                      value={group.dates.map((d) => dayjs(d).toDate())}
                      onChange={(dates: any) => {
                        onDateGroupChange(
                          index,
                          dates.map((d: any) => d.format('YYYY-MM-DD'))
                        )
                      }}
                      // 근무기록 화면과 같은 표기(12월 4일 (금))
                      format="M월 D일 (ddd)"
                      weekStartDayIndex={1}
                      mapDays={({ date }) => ({ className: weekendClassName(date.toDate()) })}
                      containerClassName="w-full"
                      inputClass={`w-full ${FIELD_CLASS}`}
                      title={dateGroups.length > 1 ? `기간 ${index + 1} 날짜` : '날짜'}
                      placeholder="날짜를 눌러 선택"
                    />
                    {/* 날짜가 하나면 위 입력칸과 같은 내용이라 칩을 다시 보이지 않는다(여러 날일 때만 한눈에 보이게) */}
                    {group.dates.length > 1 && (
                      <div className="flex flex-wrap gap-1 mt-3">
                        {group.dates.map((d, i) => (
                          <Badge key={i} tone="info">
                            {dayjs(d).format('M/D')}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {requestType === 'vacation' && (
                      <div className="flex gap-1 mt-3">
                        {[
                          { value: 'annual', label: '연차' },
                          { value: 'morning', label: '오전반차' },
                          { value: 'afternoon', label: '오후반차' },
                          { value: 'special', label: '특휴/대휴' },
                        ].map(({ value, label }) => (
                          <button
                            key={value}
                            onClick={() => onVacationTypeChange(index, value)}
                            aria-pressed={group.vacationType === value}
                            // 근무기록의 근태 표시 칩과 같은 켜짐 모양(옅은 주황 바탕 + 주황 테두리 + 체크). 진한 채움은 쓰지 않는다.
                            className={`flex-1 min-h-8 inline-flex items-center justify-center gap-1 rounded-lg text-xs font-medium ring-1 ring-inset transition duration-100 ease-linear ${
                              group.vacationType === value
                                ? 'bg-orange-50 text-orange-800 ring-orange-300 dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-500/50'
                                : 'bg-white text-gray-700 ring-gray-300 hover:bg-gray-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {label}
                            {group.vacationType === value && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* 사유 입력 (휴가 / 휴일근무) */}
              {(requestType === 'vacation' || requestType === 'holiday') && (
                <div className="mb-4">
                  {/* 필수는 표시하지 않고 선택만 "(선택)"으로 적는다(근무기록 화면과 같은 방식). 출근 사유는 필수다. */}
                  <label htmlFor={memoId} className={FIELD_LABEL_CLASS}>
                    {requestType === 'holiday' ? '출근 사유' : '휴가 사유'}
                    {requestType === 'vacation' && (
                      <span className="ml-1 font-normal text-gray-500 dark:text-zinc-400">(선택)</span>
                    )}
                  </label>
                  <input
                    id={memoId}
                    type="text"
                    required={requestType === 'holiday'}
                    value={memo}
                    onChange={(e) => onMemoChange(e.target.value)}
                    placeholder={requestType === 'holiday' ? '휴일 출근 사유를 입력해주세요' : ''}
                    className={`w-full mt-1 ${FIELD_CLASS}`}
                  />
                </div>
              )}

              {/* CC 입력 */}
              <div className="mb-4">
                <label htmlFor={ccId} className={FIELD_LABEL_CLASS}>
                  참조 (CC)
                  <span className="ml-1 font-normal text-gray-500 dark:text-zinc-400">(선택)</span>
                </label>
                <div className="relative mt-1">
                  <div className="flex gap-1">
                    <input
                      id={ccId}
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
                    <Button size="sm" variant="secondary" className="shrink-0 self-center" onClick={() => onAddCcEmail(ccInput)}>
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
              </div>

              {ccError && (
                <p className="-mt-2 mb-3 text-sm text-red-600 dark:text-red-400">{ccError}</p>
              )}
            </div>
          )}
        </div>

        {step === 2 && (
          <div className="p-4 border-t dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-b-xl">
            {/* 무엇이 빠졌는지는 버튼 바로 위에 보이게 두고 화면 낭독기에도 바로 읽힌다(긴 창의 맨 아래에 숨어 있었다) */}
            {message && (
              <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">
                {message}
              </p>
            )}
            <Button onClick={onSubmit} disabled={loading || noSource} fullWidth>
              {loading
                ? isEditing
                  ? '저장 중...'
                  : '요청 중...'
                : isEditing
                  ? '수정 완료'
                  : '결재 요청'}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
