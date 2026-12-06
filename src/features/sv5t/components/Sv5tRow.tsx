import { MobileCriterionCard } from '@/shared/components/MobileCriterionCard'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import React, { useState } from 'react'
import { Eye, Pencil } from 'lucide-react'
import achievedIcon from '@/assets/registration-status/achieved.png'
import { Sv5tSelfEvaluationModal } from './Sv5tSelfEvaluationModal'
import { Sv5tDetailModal } from './Sv5tDetailModal'
import type { CriteriaProgressNode } from '../types/sv5t.types'

interface Sv5tRowProps {
  node: CriteriaProgressNode
  criteriaCode: string
  isLeaf: boolean
  isGroupBanner?: boolean
  academicYearId?: number
  onSaveProgress: (
    criteriaId: number,
    completed: boolean,
    note: string,
    transactionId?: number
  ) => Promise<void> | void
  onDeleteProgress?: (criteriaTransactionId: number, criteriaId: number) => Promise<void> | void
}

export const Sv5tRow: React.FC<Sv5tRowProps> = ({
  node,
  criteriaCode,
  isLeaf,
  isGroupBanner = false,
  academicYearId,
  onSaveProgress,
  onDeleteProgress,
}) => {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [isSelfModalOpen, setIsSelfModalOpen] = useState(false)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [detailModalMode, setDetailModalMode] = useState<'full' | 'manual-only'>('full')
  const [selfModalInitialNote, setSelfModalInitialNote] = useState<string | null>(null)
  const [selfModalInitialCompleted, setSelfModalInitialCompleted] = useState<boolean | null>(null)
  const [selfModalTransactionId, setSelfModalTransactionId] = useState<number | null>(null)

  const isSelfEvaluated = Boolean(node.isSelfEvaluated)

  // 1. Group banner row (e.g. 1.3: Đạt thêm 01 trong 05 tiêu chí sau:)
  if (isGroupBanner) {
    if (isMobile) return <MobileCriterionCard code={criteriaCode} title={node.name} group />
    return (
      <div className="student-score-group flex items-stretch bg-muted/40 border-b border-border text-xs min-h-[38px] select-none">
        {/* Mã TC (86px) */}
        <div className="w-[86px] min-w-[86px] max-w-[86px] px-1 py-2 flex items-center justify-center border-r border-border font-semibold text-primary shrink-0 text-center">
          {criteriaCode}
        </div>
        {/* Nội dung gộp (căn giữa theo yêu cầu của giao diện) */}
        <div className="flex-1 px-3 py-2 flex items-center justify-center text-center font-medium text-foreground">
          {node.name}
        </div>
      </div>
    )
  }

  const isEventRecorded = Boolean(node.isSystemCompleted ?? node.isSystemRecorded)
  const requiredOccurrences = node.requiredOccurrences || 1
  const isMultiOccurrence = requiredOccurrences > 1
  const totalOccurrences = node.recordedOccurrences || 0
  const systemOccurrences =
    typeof node.systemOccurrences === 'number'
      ? node.systemOccurrences
      : isEventRecorded || node.isSystemRecorded
        ? Math.max(0, totalOccurrences - (typeof node.manualOccurrences === 'number' ? node.manualOccurrences : 0))
        : 0
  const manualOccurrences =
    typeof node.manualOccurrences === 'number'
      ? node.manualOccurrences
      : isSelfEvaluated
        ? Math.max(1, totalOccurrences - systemOccurrences)
        : 0

  const combinedResultLabel = isMultiOccurrence
    ? node.isCompleted
      ? `${totalOccurrences}/${requiredOccurrences} · Đạt`
      : totalOccurrences > 0
        ? `${totalOccurrences}/${requiredOccurrences} lần`
        : 'Chưa đạt'
    : node.isCompleted
      ? 'Đạt'
      : 'Chưa đạt'

  const combinedResultBadge = (
    <span
      data-testid="sv5t-combined-result"
      className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${
        node.isCompleted
          ? 'font-semibold text-emerald-600 dark:text-emerald-400'
          : isMultiOccurrence && totalOccurrences > 0
            ? 'font-medium text-primary'
            : 'font-medium text-muted-foreground'
      }`}
    >
      {node.isCompleted && (
        <img src={achievedIcon} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
      )}
      <span>{combinedResultLabel}</span>
    </span>
  )

  const recordedText = isMultiOccurrence
    ? systemOccurrences > 0
      ? `${systemOccurrences} lần`
      : 'Chưa ghi nhận'
    : isEventRecorded
      ? 'Đạt'
      : 'Chưa ghi nhận'

  const evaluationText = isMultiOccurrence
    ? manualOccurrences > 0
      ? `${manualOccurrences} lần`
      : 'Đánh giá'
    : isSelfEvaluated
      ? node.isCompleted
        ? 'Đạt'
        : 'Chưa đạt'
      : 'Đánh giá'

  const hasPositiveEvaluation = isMultiOccurrence ? manualOccurrences > 0 : isSelfEvaluated && node.isCompleted

  const handleOpenEvaluation = () => {
    if (isMultiOccurrence && manualOccurrences > 0) {
      setDetailModalMode('manual-only')
      setIsDetailModalOpen(true)
      return
    }
    setSelfModalInitialNote(isSelfEvaluated ? node.selfEvaluationNote || '' : '')
    setSelfModalInitialCompleted(isSelfEvaluated)
    setSelfModalTransactionId(node.manualTransactionId ?? null)
    setIsSelfModalOpen(true)
  }

  return (
    <>
      {isMobile ? (
        <MobileCriterionCard
          code={criteriaCode}
          title={node.name}
          note={node.note || undefined}
          result={combinedResultBadge}
          group={!isLeaf}
          recorded={recordedText}
          evaluation={evaluationText}
          evaluated={hasPositiveEvaluation}
          onEvaluate={handleOpenEvaluation}
          onDetail={() => {
            setDetailModalMode('full')
            setIsDetailModalOpen(true)
          }}
        />
      ) : (
        <div className="group/row student-score-row sv5t-columns flex items-stretch border-b border-border text-xs min-h-[40px] bg-background hover:bg-muted/20 transition-colors">
          {/* 1. Mã TC (86px) */}
          <div className="w-[86px] min-w-[86px] max-w-[86px] px-1 py-2.5 flex items-center justify-center border-r border-border font-medium text-foreground/80 shrink-0 text-center">
            {criteriaCode}
          </div>

          {/* 2. Tên tiêu chuẩn (flex-1) */}
          <div className="flex-1 min-w-[280px] px-3 py-2.5 flex flex-col justify-center border-r border-border">
            <span className="text-foreground/90 leading-relaxed font-normal">{node.name}</span>
            {node.note && (
              <span className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                {node.note}
              </span>
            )}
          </div>

          {/* 3. Dữ liệu ghi nhận (136px) */}
          <div className="w-[136px] min-w-[136px] max-w-[136px] px-2 py-2.5 flex items-center justify-center border-r border-border shrink-0 text-center">
            <span className="student-score-label">Ghi nhận</span>
            {isMultiOccurrence ? (
              systemOccurrences > 0 ? (
                <span
                  className={`text-xs font-medium ${isEventRecorded ? 'text-emerald-700 dark:text-emerald-400' : 'text-primary'}`}
                >
                  {systemOccurrences} lần
                </span>
              ) : (
                <span className="text-muted-foreground/50 font-medium">—</span>
              )
            ) : isEventRecorded ? (
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 block">
                Đạt
              </span>
            ) : (
              <span className="text-muted-foreground/50 font-medium">—</span>
            )}
          </div>

          {/* 4. SV đánh giá (136px) */}
          <div className="w-[136px] min-w-[136px] max-w-[136px] px-2 py-2.5 flex items-center justify-center border-r border-border shrink-0 text-center">
            <span className="student-score-label">Tự đánh giá</span>
            {isLeaf ? (
              <Tooltip
                content={
                  isMultiOccurrence && manualOccurrences > 0
                    ? 'Nhấp để xem, chỉnh sửa hoặc thêm lần tự đánh giá'
                    : 'Nhấp để tự đánh giá tiêu chuẩn và bổ sung minh chứng'
                }
              >
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={handleOpenEvaluation}
                  className="h-8 px-0 hover:bg-transparent"
                >
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      hasPositiveEvaluation
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100/70 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-background text-foreground/80 border border-border hover:border-primary/50 hover:text-primary'
                    }`}
                  >
                    <span>{evaluationText}</span>
                    <Pencil className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                  </span>
                </Button>
              </Tooltip>
            ) : (
              <span className="text-muted-foreground/50 font-medium">—</span>
            )}
          </div>

          {/* 5. Kết quả / Chi tiết (184px) */}
          <div className="w-[184px] min-w-[184px] max-w-[184px] px-2 py-2.5 flex items-center justify-center gap-2 shrink-0 text-center">
            <span className="student-score-label">Kết quả / Chi tiết</span>
            {combinedResultBadge}
            <Tooltip content="Xem chi tiết tiêu chí và minh chứng">
              <Button
                variant="ghost"
                size="icon"
                type="button"
                aria-label="Chi tiết"
                onClick={() => {
                  setDetailModalMode('full')
                  setIsDetailModalOpen(true)
                }}
                className="h-8 w-8 shrink-0 text-primary hover:bg-primary/10 transition-colors cursor-pointer"
              >
                <Eye className="h-4 w-4" />
              </Button>
            </Tooltip>
          </div>
        </div>
      )}

      {/* Modal tự đánh giá */}
      {isSelfModalOpen && (
        <Sv5tSelfEvaluationModal
          isOpen={isSelfModalOpen}
          onClose={() => setIsSelfModalOpen(false)}
          criterionName={node.name}
          criteriaCode={criteriaCode}
          isCompleted={
            selfModalInitialCompleted !== null ? selfModalInitialCompleted : isSelfEvaluated
          }
          currentNote={
            selfModalInitialNote !== null
              ? selfModalInitialNote
              : isSelfEvaluated
                ? node.selfEvaluationNote || ''
                : ''
          }
          onSave={async (completed, note) => {
            const finalNote = completed ? note : ''
            await onSaveProgress(
              node.criteriaId,
              completed,
              finalNote,
              selfModalTransactionId ?? undefined
            )
            setIsSelfModalOpen(false)
          }}
          onDelete={
            selfModalTransactionId && onDeleteProgress
              ? async () => {
                  await onDeleteProgress(selfModalTransactionId, node.criteriaId)
                  setIsSelfModalOpen(false)
                }
              : undefined
          }
        />
      )}

      {/* Modal chi tiết */}
      {isDetailModalOpen && (
        <Sv5tDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          node={node}
          criteriaCode={criteriaCode}
          academicYearId={academicYearId}
          mode={detailModalMode}
          onOpenSelfEvaluation={
            isLeaf
              ? (currentNote?: string, isCompleted?: boolean, transactionId?: number) => {
                  const resolvedCompleted = isCompleted ?? isSelfEvaluated
                  setSelfModalInitialNote(
                    resolvedCompleted ? (currentNote ?? node.selfEvaluationNote ?? '') : ''
                  )
                  setSelfModalInitialCompleted(resolvedCompleted)
                  setSelfModalTransactionId(transactionId ?? null)
                  setIsDetailModalOpen(false)
                  setIsSelfModalOpen(true)
                }
              : undefined
          }
          onDeleteManualTransaction={onDeleteProgress}
        />
      )}
    </>
  )
}
