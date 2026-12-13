import { CustomSelect } from './CustomSelect'

export function SemesterFilter({
  semesters,
  value,
  loading,
  catalogUnavailable,
  onRetryCatalog,
  onChange,
}: {
  semesters: { id: string; name: string }[]
  value: string | undefined
  loading: boolean
  catalogUnavailable: boolean
  onRetryCatalog: () => void
  onChange: (value: string) => void
}) {
  const options = [
    { value: '', label: 'Tất cả học kỳ' },
    ...semesters.map(({ id, name }) => ({ value: id, label: name })),
  ]

  return (
    <>
      <CustomSelect
        label="Học kỳ"
        value={value}
        placeholder={loading ? 'Đang tải học kỳ…' : 'Chọn lại học kỳ'}
        options={options}
        onChange={onChange}
        disabled={loading}
      />
      {catalogUnavailable ? (
        <div className="module-class-filter flex items-center gap-2">
          <span role="alert">Không tải được danh mục học kỳ.</span>
          <button type="button" className="button secondary small" onClick={onRetryCatalog}>Thử lại</button>
        </div>
      ) : !loading && value === undefined && (
        <p className="module-class-filter" role="alert">Vui lòng chọn lại học kỳ.</p>
      )}
    </>
  )
}
