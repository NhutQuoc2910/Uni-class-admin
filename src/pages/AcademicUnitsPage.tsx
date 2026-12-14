import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ConfirmAction } from '../components/common/ConfirmAction'
import { CustomSelect } from '../components/common/CustomSelect'
import { FormDialog } from '../components/common/FormDialog'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { TableSkeleton } from '../components/common/Skeleton'
import { StatusBadge } from '../components/common/StatusBadge'
import {
  createAcademicUnit, listAcademicUnits, setUnitArchived, updateAcademicUnit,
  type AcademicUnit, type AcademicUnitInput, type AcademicUnitStatus,
} from '../services/academicUnitService'
import { errorMessage, isUncertainWrite } from '../services/api'
import { getSession } from '../services/session'
import type { UserRole } from '../services/userService'

const programs = ['Đại học chính quy', 'Đại học tài năng', 'Đại học liên kết quốc tế']
  .map(program => ({ value: program, label: program }))

function UnitForm({ unit, pending, uncertain, error, onSave, onDismiss, onRefresh }: {
  unit?: AcademicUnit
  pending: boolean
  uncertain: boolean
  error: string
  onSave: (role: UserRole, input: AcademicUnitInput) => void
  onDismiss: () => void
  onRefresh: () => void
}) {
  const [role, setRole] = useState<UserRole>(unit?.role ?? 'ROLE_STUDENT')
  const [educationProgram, setEducationProgram] = useState(unit?.educationProgram ?? '')
  const student = role === 'ROLE_STUDENT'
  const missingProgram = student && !educationProgram

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (missingProgram) return
    const values = new FormData(event.currentTarget)
    const name = String(values.get('name') ?? '').trim()
    const facultyName = String(values.get('facultyName') ?? '').trim()
    const fields: AcademicUnitInput = student ? { name, facultyName, educationProgram } : { name }
    onSave(role, fields)
  }

  return (
    <FormDialog title={unit ? 'Sửa danh mục' : 'Thêm danh mục'} pending={pending} onDismiss={onDismiss}>
      <form className="grid gap-3" onSubmit={submit}>
        <fieldset className="grid gap-3" disabled={pending || uncertain}>
          {!unit && <CustomSelect label="Loại danh mục" value={role}
            disabled={pending || uncertain}
            options={[
              { value: 'ROLE_STUDENT', label: 'Ngành sinh viên' },
              { value: 'ROLE_LECTURER', label: 'Khoa hoặc bộ môn giảng viên' },
            ]}
            onChange={value => {
              setRole(value as UserRole)
              setEducationProgram('')
            }} />}
          <label className="field">{student ? 'Tên ngành' : 'Tên khoa hoặc bộ môn'}
            <input required name="name" maxLength={100} defaultValue={unit?.name ?? ''} />
          </label>
          {student && <>
            <label className="field">Khoa phụ trách<input required name="facultyName" maxLength={100} defaultValue={unit?.facultyName ?? ''} /></label>
            <CustomSelect label="Hệ đào tạo" value={educationProgram} options={programs}
              placeholder="Chọn hệ đào tạo" onChange={setEducationProgram} disabled={pending || uncertain} required />
          </>}
        </fieldset>
        {error && <p className="error-text" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" disabled={pending} onClick={onDismiss}>Đóng</button>
          {uncertain
            ? <button type="button" className="button primary" disabled={pending} onClick={onRefresh}>Tải lại danh mục</button>
            : <button type="submit" className="button primary" disabled={pending || missingProgram}>{pending ? 'Đang lưu…' : 'Lưu danh mục'}</button>}
        </div>
      </form>
    </FormDialog>
  )
}

type UnitDialog = { kind: 'create' } | { kind: 'edit' | 'lifecycle'; unit: AcademicUnit }

export function AcademicUnitsPage() {
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<AcademicUnitStatus | ''>('')
  const [page, setPage] = useState(0)
  const [dialog, setDialog] = useState<UnitDialog | null>(null)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const client = useQueryClient()

  const units = useQuery({
    queryKey: ['academic-units', role, status, page],
    queryFn: ({ signal }) => listAcademicUnits({ role: role || undefined, lifecycleStatus: status || undefined, page }, signal),
  })

  function open(next: UnitDialog | null) {
    if (pending) return
    setDialog(next)
    setError('')
    setUncertain(false)
    setMessage('')
  }

  function invalidate() {
    return Promise.all([
      client.invalidateQueries({ queryKey: ['academic-units'] }),
      client.invalidateQueries({ queryKey: ['user'] }),
      client.invalidateQueries({ queryKey: ['audit-events'] }),
    ])
  }

  async function write(action: () => Promise<AcademicUnit>, notice: string) {
    if (pending || uncertain) return
    const session = getSession()
    setPending(true)
    setError('')
    try {
      await action()
      if (getSession() !== session) return
      setDialog(null)
      setMessage(notice)
      await invalidate()
    } catch (failure) {
      if (getSession() !== session) return
      const unknown = isUncertainWrite(failure)
      setUncertain(unknown)
      setError(unknown ? 'Chưa xác nhận được kết quả. Hãy tải lại danh mục trước khi thao tác tiếp.' : errorMessage(failure))
    } finally {
      setPending(false)
    }
  }

  async function refresh() {
    if (pending) return
    const session = getSession()
    setPending(true)
    try {
      await units.refetch({ throwOnError: true })
      if (getSession() !== session) return
      setDialog(null)
      setUncertain(false)
      setMessage('Đã tải lại danh mục.')
      await invalidate()
    } catch (failure) {
      if (getSession() === session) setError(errorMessage(failure))
    } finally {
      setPending(false)
    }
  }

  function save(unitRole: UserRole, data: AcademicUnitInput) {
    if (dialog?.kind === 'create') {
      void write(() => createAcademicUnit({ ...data, role: unitRole }), 'Đã thêm danh mục.')
    } else if (dialog?.kind === 'edit') {
      const { unit } = dialog
      const changes: Partial<AcademicUnitInput> = {}
      for (const key of ['name', 'facultyName', 'educationProgram'] as const) {
        if (data[key] !== undefined && data[key] !== unit[key]) changes[key] = data[key]
      }
      if (!Object.keys(changes).length) setError('Chưa có thay đổi để lưu.')
      else void write(() => updateAcademicUnit(unit.key, changes), 'Đã cập nhật danh mục.')
    }
  }

  const lifecycleUnit = dialog?.kind === 'lifecycle' ? dialog.unit : undefined
  const archive = lifecycleUnit?.lifecycleStatus === 'ACTIVE'
  const actionLabel = archive ? 'Ngừng sử dụng' : 'Khôi phục'

  return (
    <div className="page-stack">
      {message && <p className="success-notice" role="status">{message}</p>}
      <section className="bento-card overflow-hidden" aria-label="Danh mục ngành và đơn vị">
        <div className="filters">
          <CustomSelect label="Vai trò" value={role}
            options={[
              { value: '', label: 'Tất cả vai trò' },
              { value: 'ROLE_STUDENT', label: 'Sinh viên' },
              { value: 'ROLE_LECTURER', label: 'Giảng viên' },
            ]}
            onChange={value => { setRole(value as UserRole | ''); setPage(0) }} />
          <CustomSelect label="Trạng thái" value={status}
            options={[
              { value: '', label: 'Tất cả trạng thái' },
              { value: 'ACTIVE', label: 'Đang sử dụng' },
              { value: 'ARCHIVED', label: 'Ngừng sử dụng' },
            ]}
            onChange={value => { setStatus(value as AcademicUnitStatus | ''); setPage(0) }} />
          <button className="button primary ml-auto" type="button" disabled={pending} onClick={() => open({ kind: 'create' })}>
            <Plus size={16} aria-hidden="true" /> Thêm danh mục
          </button>
        </div>
        <QueryState loading={units.isPending} error={units.error} retry={() => void units.refetch()} skeleton={<TableSkeleton rows={6} cols={7} />}>
          {units.data?.items.length ? <div className="table-scroll">
            <table>
              <thead><tr>
                <th scope="col">Tên danh mục</th><th scope="col">Mã</th><th scope="col">Vai trò</th>
                <th scope="col">Khoa phụ trách</th><th scope="col">Hệ đào tạo</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th>
              </tr></thead>
              <tbody>{units.data.items.map(unit => <tr key={unit.key}>
                <th scope="row">{unit.name}</th>
                <td className="font-mono-num">{unit.code}</td>
                <td>{unit.role === 'ROLE_STUDENT' ? 'Sinh viên' : 'Giảng viên'}</td>
                <td>{unit.facultyName ?? '—'}</td>
                <td>{unit.educationProgram ?? '—'}</td>
                <td><StatusBadge status={unit.lifecycleStatus} label={unit.lifecycleStatus === 'ACTIVE' ? 'Đang sử dụng' : 'Ngừng sử dụng'} /></td>
                <td className="cell-nowrap"><div className="flex flex-wrap gap-2">
                  <button type="button" className="button secondary small" disabled={pending || units.isFetching} onClick={() => open({ kind: 'edit', unit })}>Sửa</button>
                  <button type="button" className="button secondary small" disabled={pending || units.isFetching} onClick={() => open({ kind: 'lifecycle', unit })}>
                    {unit.lifecycleStatus === 'ACTIVE' ? 'Ngừng sử dụng' : 'Khôi phục'}
                  </button>
                </div></td>
              </tr>)}</tbody>
            </table>
          </div> : <p className="notice">Chưa tìm thấy danh mục phù hợp.</p>}
          {units.data && <Pagination data={units.data} onPage={setPage} />}
        </QueryState>
      </section>
      {!!dialog && dialog.kind !== 'lifecycle' && <UnitForm unit={dialog.kind === 'edit' ? dialog.unit : undefined}
        pending={pending} error={error} uncertain={uncertain} onSave={save} onDismiss={() => open(null)} onRefresh={() => void refresh()} />}
      {lifecycleUnit && <ConfirmAction title={`${actionLabel} danh mục`} confirmLabel={`Xác nhận ${actionLabel.toLowerCase()}`}
        pending={pending} error={error} uncertain={uncertain} onDismiss={() => open(null)} onRefresh={() => void refresh()}
        onConfirm={() => void write(() => setUnitArchived(lifecycleUnit.key, archive),
          archive ? 'Đã ngừng sử dụng danh mục.' : 'Đã khôi phục danh mục.')}>
        {actionLabel} <strong>{lifecycleUnit.name}</strong>?
        {archive && ' Mã và hồ sơ đã cấp được giữ lại.'}
      </ConfirmAction>}
    </div>
  )
}
