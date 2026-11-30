import { CustomSelect } from './CustomSelect'

export function SemesterFilter({
  semesters,
  value,
  onChange,
  inline = false,
  menuAlign = 'left',
}: {
  semesters: string[]
  value: string
  onChange: (value: string) => void
  inline?: boolean
  menuAlign?: 'left' | 'right'
}) {
  const options = [
    { value: '', label: 'Tất cả học kỳ' },
    ...(value && !semesters.includes(value) ? [{ value, label: value }] : []),
    ...semesters.map(semester => ({ value: semester, label: semester })),
  ]

  return (
    <CustomSelect
      label="Học kỳ"
      value={value}
      options={options}
      onChange={onChange}
      inline={inline}
      menuAlign={menuAlign}
    />
  )
}
