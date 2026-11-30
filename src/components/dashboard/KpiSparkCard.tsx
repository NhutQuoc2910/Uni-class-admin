import type { LucideIcon } from 'lucide-react'
import type { WeeklyCountPoint } from '../../services/dashboardService'

const number = new Intl.NumberFormat('vi-VN')

export function KpiSparkCard({
  title,
  value,
  subItems,
  series,
  Icon,
}: {
  title: string
  value: number
  subItems: Array<{ label: string; value: number; tone?: 'default' | 'danger' }>
  series: WeeklyCountPoint[]
  Icon: LucideIcon
}) {
  const max = Math.max(1, ...series.map(point => point.count))

  return (
    <article className="bento-card p-5 grid gap-4 overflow-hidden min-w-0">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="bento-icon-box">
            <Icon size={18} aria-hidden="true" />
          </span>
          <h2 className="truncate">{title}</h2>
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] shrink-0">
          6 tuần gần đây
        </span>
      </div>

      <div className="flex items-end justify-between gap-4 min-w-0">
        <div className="grid gap-2 min-w-0">
          <strong className="font-mono-num text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {number.format(value)}
          </strong>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
            {subItems.map(item => (
              <span key={item.label} className="inline-flex items-center gap-1">
                <span>{item.label}:</span>
                <b
                  className={`font-mono-num ${
                    item.tone === 'danger' ? 'text-[var(--danger-text)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {number.format(item.value)}
                </b>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-end gap-1.5 h-14 shrink-0" aria-label={`Biểu đồ mini ${title}`}>
          {series.map((point, index) => {
            const pct = Math.max(14, Math.round((point.count / max) * 100))
            const isPeak = point.count > 0 && point.count === max
            return (
              <div
                key={`${point.weekLabel}-${index}`}
                title={`Tuần ${point.weekLabel}: ${number.format(point.count)}`}
                className="w-2.5 rounded-full transition-all"
                style={{
                  height: `${pct}%`,
                  background: isPeak ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}
              />
            )
          })}
        </div>
      </div>
    </article>
  )
}
