import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatAttendanceRate } from '../../lib/attendance'
import type { AttendanceRow } from '../../services/dashboardService'

export default function AttendanceChart({ rows }: { rows: AttendanceRow[] }) {
  return (
    <div className="p-4 min-w-0" aria-label="Biểu đồ tỷ lệ chuyên cần theo lớp" role="img">
      <ResponsiveContainer width="100%" height={Math.max(195, rows.length * 34 + 42)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 6, right: 20, left: 4, bottom: 4 }}>
          <CartesianGrid horizontal={false} stroke="var(--border-subtle)" />
          <XAxis
            type="number"
            domain={[0, 100]}
            tickFormatter={value => `${value}%`}
            fontSize={12}
            tick={{ fill: 'var(--text-secondary)' }}
          />
          <YAxis
            type="category"
            dataKey="classCode"
            width={92}
            fontSize={12}
            tick={{ fill: 'var(--text-secondary)' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: '10px',
              color: 'var(--text-primary)',
            }}
            formatter={value => [formatAttendanceRate(value == null ? null : Number(value)), 'Chuyên cần']}
          />
          <Bar dataKey={(row: AttendanceRow) => row.attendanceSummary?.rate ?? null} fill="var(--accent-primary)" maxBarSize={18} radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
