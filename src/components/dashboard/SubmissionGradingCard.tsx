import { FileCheck2, Sparkles } from 'lucide-react'

const number = new Intl.NumberFormat('vi-VN')

export function SubmissionGradingCard({
  submissionRate,
  enrolledSubmittedCount,
  expectedSubmissionCount,
  onTimeSubmittedCount,
  lateSubmittedCount,
  gradingRate,
  gradedFileSubmissionCount,
  submissionCount,
  ungradedSubmissionCount,
  directGradedCount,
}: {
  submissionRate: number | null
  enrolledSubmittedCount: number
  expectedSubmissionCount: number
  onTimeSubmittedCount: number
  lateSubmittedCount: number
  gradingRate: number | null
  gradedFileSubmissionCount: number
  submissionCount: number
  ungradedSubmissionCount: number
  directGradedCount: number
}) {
  const subPct = submissionRate === null ? 0 : Math.max(0, Math.min(100, submissionRate))
  const gradePct = gradingRate === null ? 0 : Math.max(0, Math.min(100, gradingRate))

  return (
    <article className="bento-card p-5 flex flex-col justify-between gap-4 overflow-hidden min-w-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="bento-icon-box">
          <FileCheck2 size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="truncate">Tiến độ nộp & chấm bài</h2>
          <p className="text-xs text-[var(--text-secondary)]">Theo dõi bài nộp tệp của sinh viên</p>
        </div>
      </div>

      <div className="grid gap-3.5">
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[var(--text-primary)]">Tỷ lệ nộp tệp</span>
            <span className="font-mono-num text-[var(--text-secondary)]">
              {number.format(enrolledSubmittedCount)}/{number.format(expectedSubmissionCount)} ·{' '}
              <b className="text-[var(--text-primary)]">
                {submissionRate === null ? '—' : `${number.format(submissionRate)}%`}
              </b>
            </span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${subPct}%`, backgroundColor: 'var(--accent-primary)' }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
            <span>Đúng hạn: <b className="font-mono-num text-[var(--text-primary)]">{number.format(onTimeSubmittedCount)}</b></span>
            <span>Nộp muộn: <b className="font-mono-num text-[var(--text-primary)]">{number.format(lateSubmittedCount)}</b></span>
          </div>
        </div>

        <div className="grid gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[var(--text-primary)]">Tỷ lệ đã chấm</span>
            <span className="font-mono-num text-[var(--text-secondary)]">
              {number.format(gradedFileSubmissionCount)}/{number.format(submissionCount)} ·{' '}
              <b className="text-[var(--text-primary)]">
                {gradingRate === null ? '—' : `${number.format(gradingRate)}%`}
              </b>
            </span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${gradePct}%`, backgroundColor: 'var(--accent-secondary)' }}
            />
          </div>
        </div>
      </div>

      <div className="bento-inset flex items-start gap-2.5 p-3 text-xs text-[var(--text-secondary)]">
        <Sparkles size={15} className="mt-0.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
        <span>
          Còn <b className="font-mono-num text-[var(--text-primary)]">{number.format(ungradedSubmissionCount)} bài chờ chấm</b>{' '}
          và <b className="font-mono-num text-[var(--text-primary)]">{number.format(directGradedCount)} lượt chấm trực tiếp</b> không qua tệp.
        </span>
      </div>
    </article>
  )
}
