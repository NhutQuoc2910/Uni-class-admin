import { CalendarDays } from 'lucide-react'
import type { ScheduleHeatmapCell } from '../../services/dashboardService'

const DAY_LABELS = [
  { day: 1, label: 'T2' },
  { day: 2, label: 'T3' },
  { day: 3, label: 'T4' },
  { day: 4, label: 'T5' },
  { day: 5, label: 'T6' },
  { day: 6, label: 'T7' },
  { day: 7, label: 'CN' },
] as const

const SLOT_LABELS = [
  { slot: 1, label: 'Sáng 1', hint: '< 09:30' },
  { slot: 2, label: 'Sáng 2', hint: '09:30–11:59' },
  { slot: 3, label: 'Chiều 1', hint: '12:00–14:59' },
  { slot: 4, label: 'Chiều 2', hint: '15:00–17:29' },
  { slot: 5, label: 'Tối', hint: '>= 17:30' },
] as const

export function ScheduleHeatmapCard({ cells }: { cells: ScheduleHeatmapCell[] }) {
  const map = new Map<string, number>()
  let maxCount = 0
  for (const cell of cells) {
    map.set(`${cell.dayOfWeek}-${cell.slot}`, cell.classCount)
    if (cell.classCount > maxCount) maxCount = cell.classCount
  }

  return (
    <section className="bento-card p-5 flex flex-col justify-between gap-4 overflow-hidden min-w-0" aria-labelledby="heatmap-title">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="bento-icon-box">
            <CalendarDays size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="heatmap-title" className="truncate">Mật độ lịch học</h2>
            <p className="text-xs text-[var(--text-secondary)]">Số lớp đang hoạt động theo thứ & ca</p>
          </div>
        </div>
      </div>

      <div className="grid gap-2">
        {SLOT_LABELS.map(({ slot, label, hint }) => (
          <div key={slot} className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-secondary)]" title={hint}>
              {label}
            </span>
            {DAY_LABELS.map(({ day, label: dayLabel }) => {
              const count = map.get(`${day}-${slot}`) ?? 0
              const ratio = maxCount > 0 ? count / maxCount : 0
              const background =
                count === 0
                  ? 'var(--bg-elevated)'
                  : ratio >= 0.7
                    ? 'var(--accent-primary)'
                    : ratio >= 0.35
                      ? 'var(--accent-secondary)'
                      : 'var(--accent-pill-bg)'
              const color =
                count === 0
                  ? 'var(--text-muted)'
                  : ratio >= 0.7
                    ? 'var(--cta-primary-fg)'
                    : ratio >= 0.35
                      ? '#FFFFFF'
                      : 'var(--accent-pill-fg)'

              return (
                <div
                  key={`${day}-${slot}`}
                  title={`${dayLabel} (${hint}): ${count} lớp`}
                  aria-label={`${dayLabel} ${label}: ${count} lớp`}
                  className="font-mono-num grid h-8 place-items-center rounded-lg text-[11px] font-bold transition-colors"
                  style={{ backgroundColor: background, color, border: '1px solid var(--border-subtle)' }}
                >
                  {count > 0 ? count : ''}
                </div>
              )
            })}
          </div>
        ))}

        <div className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] items-center gap-1.5 pt-1">
          <span />
          {DAY_LABELS.map(({ day, label }) => (
            <span key={day} className="text-center text-[11px] font-bold text-[var(--text-secondary)]">
              {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
