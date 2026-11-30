export function SemesterFilter({ semesters, value, onChange }: {
  semesters: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="field">
      <span>Học kỳ</span>
      <select value={value} onChange={event => onChange(event.target.value)}>
        <option value="">Tất cả học kỳ</option>
        {value && !semesters.includes(value) && <option value={value}>{value}</option>}
        {semesters.map(semester => <option key={semester} value={semester}>{semester}</option>)}
      </select>
    </label>
  )
}
