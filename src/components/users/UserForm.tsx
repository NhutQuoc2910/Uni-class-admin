import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { listAcademicUnits } from '../../services/academicUnitService'
import { errorMessage, isUncertainWrite, responseCode } from '../../services/api'
import { getSession } from '../../services/session'
import {
  createUser, getUserDetail, listUsers, updateUser,
  type AdminUser, type AdminUserDetail, type UpdateUserInput, type UserRole,
} from '../../services/userService'
import { FormDialog } from '../common/FormDialog'

interface FormProps {
  onDismiss: () => void
  onSaved: (user: AdminUser, message: string) => void
}

async function findExactEmail(email: string, signal: AbortSignal) {
  for (const lifecycleStatus of [undefined, 'ARCHIVED'] as const) {
    let page = 0
    while (!signal.aborted) {
      const result = await listUsers({ q: email, role: '', page, lifecycleStatus }, signal)
      const match = result.items.find(item => item.email.trim().toLowerCase() === email)
      if (match) return match
      if ((result.page + 1) * result.size >= result.totalElements || !result.items.length) break
      page++
    }
  }
}

export function CreateUserForm({ onDismiss, onSaved }: FormProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('ROLE_STUDENT')
  const [academicUnitKey, setAcademicUnitKey] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [error, setError] = useState('')
  const units = useQuery({
    queryKey: ['academic-units', 'active', role],
    queryFn: ({ signal }) => listAcademicUnits({ role, lifecycleStatus: 'ACTIVE', size: 100 }, signal),
  })
  const activeUnits = units.data?.items.filter(unit => unit.role === role && unit.lifecycleStatus === 'ACTIVE') ?? []
  const gmail = email.trim().toLowerCase()

  function review(event: FormEvent) {
    event.preventDefault()
    if (pending || uncertain) return
    if (!/^[^\s@]+@gmail\.com$/.test(gmail)) {
      setError('Vui lòng nhập địa chỉ @gmail.com.')
      return
    }
    if (!password.trim() || password.length < 6 || new TextEncoder().encode(password).length > 72) {
      setError('Mật khẩu phải có ít nhất 6 ký tự và tối đa 72 byte.')
      return
    }
    if (!fullName.trim()) {
      setError('Họ tên là thông tin bắt buộc.')
      return
    }
    if (!activeUnits.some(unit => unit.key === academicUnitKey)) {
      setError('Vui lòng chọn danh mục đang hoạt động.')
      return
    }
    setEmail(gmail)
    setError('')
    setConfirming(true)
  }

  async function save() {
    if (pending || uncertain || !confirming) return
    const session = getSession()
    setPending(true)
    setError('')
    try {
      const user = await createUser({
        fullName: fullName.trim(), email: gmail, password, role, academicUnitKey,
        ...(phone.trim() && { phone: phone.trim() }),
      })
      if (getSession() === session) onSaved(user, 'Đã tạo tài khoản.')
    } catch (failure) {
      if (getSession() !== session) return
      const unknown = isUncertainWrite(failure)
      const duplicate = responseCode(failure) === 40912
      setUncertain(unknown || duplicate)
      setConfirming(false)
      setError(unknown
        ? 'Chưa xác nhận được kết quả tạo. Hãy tra lại đúng địa chỉ Gmail đã gửi.'
        : duplicate ? 'Gmail đã được đăng ký. Hãy tra lại địa chỉ đã gửi.' : errorMessage(failure))
    } finally {
      setPassword('')
      setPending(false)
    }
  }

  async function recover() {
    if (pending || !uncertain) return
    const session = getSession()
    setPending(true)
    setError('')
    try {
      const user = await findExactEmail(gmail, AbortSignal.timeout(12_000))
      if (getSession() !== session) return
      if (user) onSaved(user, 'Đã tìm thấy tài khoản theo Gmail.')
      else {
        setUncertain(false)
        setError('Chưa tìm thấy tài khoản theo Gmail đã gửi. Hãy nhập lại mật khẩu nếu muốn tạo.')
      }
    } catch (failure) {
      if (getSession() === session) setError(errorMessage(failure))
    } finally {
      setPending(false)
    }
  }

  return (
    <FormDialog title="Tạo tài khoản" pending={pending} onDismiss={onDismiss}>
      {confirming ? (
        <>
          <p className="dialog-description">Cấp tài khoản {role === 'ROLE_STUDENT' ? 'sinh viên' : 'giảng viên'} cho <strong>{gmail}</strong> để đăng nhập app bằng mật khẩu đã nhập.</p>
          <div className="dialog-actions">
            <button type="button" className="button secondary" autoFocus disabled={pending} onClick={() => setConfirming(false)}>Quay lại</button>
            <button type="button" className="button primary" disabled={pending} onClick={() => void save()}>
              {pending ? 'Đang tạo…' : 'Xác nhận tạo'}
            </button>
          </div>
        </>
      ) : (
        <form className="grid gap-3" onSubmit={review}>
          <fieldset className="grid gap-3" disabled={pending || uncertain}>
            <label className="field">Họ tên<input required maxLength={255} value={fullName} onChange={event => setFullName(event.target.value)} /></label>
            <label className="field">Gmail<input type="email" required maxLength={255} value={email} onChange={event => setEmail(event.target.value)} /></label>
            <label className="field">Số điện thoại<input type="tel" value={phone} onChange={event => setPhone(event.target.value)} /></label>
            <label className="field">Mật khẩu
              <input type="password" autoComplete="new-password" required minLength={6} maxLength={72} value={password}
                onChange={event => setPassword(event.target.value)} />
            </label>
            <label className="field">Vai trò
              <select value={role} onChange={event => {
                setRole(event.target.value as UserRole)
                setAcademicUnitKey('')
              }}>
                <option value="ROLE_STUDENT">Sinh viên</option>
                <option value="ROLE_LECTURER">Giảng viên</option>
              </select>
            </label>
            <label className="field">{role === 'ROLE_STUDENT' ? 'Ngành học' : 'Khoa hoặc bộ môn'}
              <select required value={academicUnitKey} onChange={event => setAcademicUnitKey(event.target.value)}>
                <option value="">{units.isPending ? 'Đang tải…' : 'Chọn danh mục đang hoạt động'}</option>
                {activeUnits.map(unit => <option key={unit.key} value={unit.key}>{unit.code} · {unit.name}</option>)}
              </select>
            </label>
          </fieldset>
          {units.isError && !uncertain && <div className="error-text" role="alert">
            Không tải được danh mục. <button type="button" className="underline" onClick={() => void units.refetch()}>Tải lại danh mục</button>
          </div>}
          {units.isSuccess && !activeUnits.length && !uncertain && <p role="status">Chưa có danh mục đang hoạt động cho vai trò này.</p>}
          {error && <p className="error-text" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="button secondary" disabled={pending} onClick={onDismiss}>Đóng</button>
            {uncertain && <button type="button" className="button primary" autoFocus disabled={pending} onClick={() => void recover()}>
              {pending ? 'Đang tra cứu…' : 'Tra lại Gmail'}
            </button>}
            <button type="submit" className="button primary" disabled={pending || uncertain || !academicUnitKey}>Tiếp tục</button>
          </div>
        </form>
      )}
    </FormDialog>
  )
}

const profileFields = [
  ['fullName', 'Họ tên'], ['phone', 'Số điện thoại'], ['academicDegree', 'Học vị'],
  ['academicRank', 'Học hàm'], ['position', 'Chức vụ'],
] as const

export function EditUserForm({ detail, onDismiss, onSaved }: FormProps & { detail: AdminUserDetail }) {
  const fields = detail.role === 'ROLE_STUDENT' ? profileFields.slice(0, 2) : profileFields
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || uncertain) return
    const form = new FormData(event.currentTarget)
    const changes: UpdateUserInput = {}
    for (const [key] of fields) {
      const value = String(form.get(key) ?? '').trim()
      if (value === (detail[key] ?? '')) continue
      if (key === 'fullName') changes.fullName = value
      else changes[key] = value || null
    }
    if (!Object.keys(changes).length) {
      setError('Chưa có thay đổi để lưu.')
      return
    }
    if (changes.fullName === '') {
      setError('Họ tên là thông tin bắt buộc.')
      return
    }
    const session = getSession()
    setPending(true)
    setError('')
    try {
      const user = await updateUser(detail.id, changes)
      if (getSession() === session) onSaved(user, 'Đã cập nhật hồ sơ.')
    } catch (failure) {
      if (getSession() !== session) return
      const unknown = isUncertainWrite(failure)
      setUncertain(unknown)
      setError(unknown ? 'Chưa xác nhận được kết quả lưu. Hãy tải lại hồ sơ.' : errorMessage(failure))
    } finally {
      setPending(false)
    }
  }

  async function recover() {
    if (pending || !uncertain) return
    const session = getSession()
    setPending(true)
    try {
      const user = await getUserDetail(detail.id)
      if (getSession() === session && user.id === detail.id) onSaved(user, 'Đã tải lại hồ sơ tài khoản.')
    } catch (failure) {
      if (getSession() === session) setError(errorMessage(failure))
    } finally {
      setPending(false)
    }
  }

  return (
    <FormDialog title="Sửa hồ sơ" pending={pending} onDismiss={onDismiss}>
      <form className="grid gap-3" onSubmit={event => void save(event)}>
        <fieldset className="grid gap-3" disabled={pending || uncertain}>
          {fields.map(([key, label]) => (
            <label className="field" key={key}>{label}
              <input name={key} type={key === 'phone' ? 'tel' : 'text'} required={key === 'fullName'}
                maxLength={key === 'fullName' ? 255 : key === 'phone' ? undefined : 50} defaultValue={detail[key] ?? ''} />
            </label>
          ))}
        </fieldset>
        {error && <p className="error-text" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" disabled={pending} onClick={onDismiss}>Đóng</button>
          {uncertain
            ? <button type="button" className="button primary" disabled={pending} onClick={() => void recover()}>Tải lại hồ sơ</button>
            : <button type="submit" className="button primary" disabled={pending}>{pending ? 'Đang lưu…' : 'Lưu thay đổi'}</button>}
        </div>
      </form>
    </FormDialog>
  )
}
