import { useState, type FormEvent } from 'react'
import { fromVietnamInstant, toVietnamInstant } from '../../lib/semesterDateTime'
import type { AdminSemester, SemesterInput } from '../../services/semesterService'
import { FormDialog } from '../common/FormDialog'

const dateFields = [
  { name: 'startDate', label: 'Ngày bắt đầu' },
  { name: 'endDate', label: 'Ngày kết thúc' },
] as const

const timeFields = [
  { name: 'enrollmentOpenAt', label: 'Mở đăng ký' },
  { name: 'enrollmentCloseAt', label: 'Đóng đăng ký' },
  { name: 'autoArchiveAt', label: 'Tự lưu trữ' },
] as const

export function SemesterForm({ semester, onSave, onDismiss, onRefresh, error, refreshError, uncertain, pending }: {
  semester?: AdminSemester
  onSave: (input: SemesterInput) => void
  onDismiss: () => void
  onRefresh: () => void
  error?: string
  refreshError?: string
  uncertain: boolean
  pending: boolean
}) {
  const [input, setInput] = useState<SemesterInput>(() => ({
    name: semester?.name ?? '',
    startDate: semester?.startDate ?? '',
    endDate: semester?.endDate ?? '',
    enrollmentOpenAt: fromVietnamInstant(semester?.enrollmentOpenAt),
    enrollmentCloseAt: fromVietnamInstant(semester?.enrollmentCloseAt),
    autoArchiveAt: fromVietnamInstant(semester?.autoArchiveAt),
  }))
  const [validation, setValidation] = useState('')
  const disabled = pending || uncertain

  function change(field: keyof SemesterInput, value: string) {
    setInput(current => ({ ...current, [field]: value }))
    setValidation('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    const name = input.name.replace(/[()]/g, ' ').replace(/[ \t\n\v\f\r]+/g, ' ').replace(/^ | $/g, '')
    if (!name || Array.from(name).length > 50) {
      setValidation('Nhập tên học kỳ từ 1 đến 50 ký tự.')
      return
    }
    let enrollmentOpenAt: string
    let enrollmentCloseAt: string
    let autoArchiveAt: string
    try {
      toVietnamInstant(`${input.startDate}T00:00`)
      toVietnamInstant(`${input.endDate}T00:00`)
      enrollmentOpenAt = toVietnamInstant(input.enrollmentOpenAt)
      enrollmentCloseAt = toVietnamInstant(input.enrollmentCloseAt)
      autoArchiveAt = toVietnamInstant(input.autoArchiveAt)
    } catch {
      setValidation('Nhập đầy đủ ngày và giờ hợp lệ.')
      return
    }
    if (input.startDate > input.endDate) {
      setValidation('Ngày kết thúc phải từ ngày bắt đầu trở đi.')
      return
    }
    if (Date.parse(enrollmentOpenAt) >= Date.parse(enrollmentCloseAt) ||
        Date.parse(enrollmentCloseAt) > Date.parse(autoArchiveAt)) {
      setValidation('Giờ mở phải trước giờ đóng và giờ đóng không được sau mốc tự lưu trữ.')
      return
    }
    onSave({ ...input, name, enrollmentOpenAt, enrollmentCloseAt, autoArchiveAt })
  }

  const formError = validation || (uncertain ? 'Chưa xác nhận được kết quả. Hãy tải lại danh mục trước khi thực hiện tiếp.' : error)

  return (
    <FormDialog title={semester ? 'Sửa học kỳ' : 'Tạo học kỳ'} pending={pending} onDismiss={onDismiss}>
      <form noValidate onSubmit={submit}>
        <fieldset className="grid gap-4" disabled={disabled}>
          <label className="field">
            Tên học kỳ
            <input required placeholder="HK1 2026-2027" value={input.name} onChange={event => change('name', event.target.value)} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {dateFields.map(field => (
              <label key={field.name} className="field">
                {field.label}
                <input required type="date" value={input[field.name]} onChange={event => change(field.name, event.target.value)} />
              </label>
            ))}
          </div>
          <p className="dialog-description !my-0">Các mốc đăng ký và lưu trữ dùng giờ Việt Nam (UTC+07:00).</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {timeFields.map(field => (
              <label key={field.name} className="field">
                {field.label}
                <input required type="datetime-local" step="any" value={input[field.name]} onChange={event => change(field.name, event.target.value)} />
              </label>
            ))}
          </div>
        </fieldset>
        {formError && <p className="error-text" role="alert">{formError}</p>}
        {refreshError && <p className="error-text" role="alert">{refreshError}</p>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" onClick={onDismiss} disabled={pending}>Hủy</button>
          {uncertain ? (
            <button type="button" className="button primary" onClick={onRefresh} disabled={pending}>Tải lại trạng thái</button>
          ) : (
            <button type="submit" className="button primary" disabled={pending}>{pending ? 'Đang lưu…' : 'Lưu học kỳ'}</button>
          )}
        </div>
      </form>
    </FormDialog>
  )
}
