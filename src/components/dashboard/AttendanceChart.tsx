import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AttendanceRow } from '../../services/dashboardService'

const number = new Intl.NumberFormat('vi-VN')

export default function AttendanceChart({ rows }: { rows: AttendanceRow[] }) {
  return (
    <div className="chart-area" aria-label="Biểu đồ tỷ lệ chuyên cần" role="img">
      <ResponsiveContainer width="100%" height={Math.max(185, rows.length * 34 + 45)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 6, right: 20 }}>
          <CartesianGrid horizontal={false} stroke="var(--line)" />
          <XAxis type="number" domain={[0, 100]} tickFormatter={value => value + '%'} fontSize={12} tick={{ fill: 'var(--muted)' }} />
          <YAxis type="category" dataKey="classCode" width={98} fontSize={12} tick={{ fill: 'var(--muted)' }} />
          <Tooltip formatter={value => [number.format(Number(value)) + '%', 'Có mặt']} />
          <Bar dataKey="attendanceRate" fill="var(--rich-slate-blue)" maxBarSize={19} radius={[0, 5, 5, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
