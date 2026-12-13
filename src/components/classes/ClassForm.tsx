import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { formatVietnamInstant, fromVietnamInstant, toVietnamInstant } from '../../lib/semesterDateTime'
import { errorMessage } from '../../services/api'
import {
  createClass, getClassDetail, listClasses, updateClass,
  type AdminClass, type AdminClassDetail, type ClassInput, type VisibilityOverride,
} from '../../services/classService'
import { listSemesters } from '../../services/semesterService'
import { FormDialog } from '../common/FormDialog'
import { ClassAccountPicker, type AccountChoice } from './ClassAccountPicker'
import { classFormWrite, useClassWrite } from './useClassWrite'

const selectableSemesters = { selectableOnly: true }

function matchesInput(course: AdminClass, input: ClassInput) {
  const sameWindow = input.enrollmentOpenAt === null && input.enrollmentCloseAt === null
    ? course.inheritsSemesterWindow
    : !course.inheritsSemesterWindow
      && fromVietnamInstant(course.enrollmentOpenAt) === fromVietnamInstant(input.enrollmentOpenAt)
      && fromVietnamInstant(course.enrollmentCloseAt) === fromVietnamInstant(input.enrollmentCloseAt)
  return course.code === input.code && course.name === input.name && course.semesterId === input.semesterId
    && course.lecturerId === input.lecturerId && (course.room || null) === input.room
    && course.maxStudents === input.maxStudents && course.visibilityOverride === input.visibilityOverride && sameWindow
}

async function findSubmittedClass(input: ClassInput, signal: AbortSignal) {
  for (let page = 0; ; page++) {
    const result = await listClasses({ q: input.code, semesterId: input.semesterId, page, status: '' }, signal)
    if (result.items.some(course => matchesInput(course, input))) return true
    if (!result.items.length || (page + 1) * result.size >= result.totalElements) return false
  }
}

export function ClassForm({ course, onSaved, onDismiss, onResolved }: {
  course?: AdminClassDetail
  onSaved: () => void
  onDismiss: () => void
  onResolved: (notice: string) => void
}) {
  const semesters = useQuery({
    queryKey: ['semesters', selectableSemesters],
    queryFn: ({ signal }) => listSemesters(selectableSemesters, signal),
  })
  const [semesterChoice, setSemesterChoice] = useState<string | null>(course?.semesterId ?? null)
  const [lecturer, setLecturer] = useState<AccountChoice | null>(
    course?.lecturerId ? { id: course.lecturerId, fullName: course.lecturerName } : null,
  )
  const [customWindow, setCustomWindow] = useState(course?.inheritsSemesterWindow === false)
  const [open, setOpen] = useState<string | null>(customWindow ? fromVietnamInstant(course?.enrollmentOpenAt) : null)
  const [close, setClose] = useState<string | null>(customWindow ? fromVietnamInstant(course?.enrollmentCloseAt) : null)
  const [visibility, setVisibility] = useState<VisibilityOverride>(course?.visibilityOverride ?? 'AUTO')
  const [validationError, setValidationError] = useState('')
  const save = useClassWrite<ClassInput>({
    mutationKey: course ? [classFormWrite.edit, course.id] : ['class-create'],
    classId: course?.id,
    send: (input, requestId) => course ? updateClass(course.id, input, requestId) : createClass(input, requestId),
    verify: async (input, signal) => {
      if (course) {
        const detail = await getClassDetail(course.id, signal)
        if (detail.id !== course.id) throw new Error('Phản hồi không khớp lớp đã thao tác.')
        const verified = matchesInput(detail, input)
        const notice = verified
          ? `Lớp ${detail.code} đã có cấu hình vừa gửi.`
          : `Đã tải lại lớp ${detail.code}. Cấu hình hiện tại khác với yêu cầu vừa gửi.`
        return { notice }
      }
      const found = await findSubmittedClass(input, signal)
      return {
        notice: found
          ? `Tìm thấy lớp ${input.code} có cấu hình vừa gửi trong học kỳ đã chọn.`
          : `Chưa tìm thấy lớp ${input.code} có cấu hình vừa gửi trong học kỳ đã chọn.`,
      }
    },
  })

  const items = semesters.data ?? []
  const semesterId = semesterChoice ?? items.find(item => item.defaultSelected)?.id ?? ''
  const selected = items.find(item => item.id === semesterId)
  const mayForcePublic = (id: string) => items.some(item => item.id === id)
    || (course?.semesterId === id && course.visibilityOverride === 'FORCE_PUBLIC')
  const permittedVisibility = visibility === 'FORCE_PUBLIC' && !mayForcePublic(semesterId) ? 'AUTO' : visibility
  const sameSemester = Boolean(course && course.semesterId === semesterId)
  const keepCurrentSemester = Boolean(course?.semesterId && !items.some(item => item.id === course.semesterId))
  const inheritedOpen = selected?.enrollmentOpenAt ?? (sameSemester && course?.inheritsSemesterWindow ? course.enrollmentOpenAt : null)
  const inheritedClose = selected?.enrollmentCloseAt ?? (sameSemester && course?.inheritsSemesterWindow ? course.enrollmentCloseAt : null)
  const localOpen = open ?? fromVietnamInstant(inheritedOpen)
  const localClose = close ?? fromVietnamInstant(inheritedClose)
  const { pending, uncertain, recoveryPending, recoveryError } = save
  const error = validationError || (save.error ? errorMessage(save.error) : '')
  const archived = course?.status === 'ARCHIVED'
  const canSave = !archived && Boolean(lecturer && semesterId && (selected || sameSemester))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave || !lecturer || pending || uncertain || recoveryPending) return
    save.reset()
    setValidationError('')

    const fields = new FormData(event.currentTarget)
    const code = String(fields.get('code') ?? '').trim()
    const name = String(fields.get('name') ?? '').trim()
    const room = String(fields.get('room') ?? '').trim()
    const maxStudents = Number(fields.get('maxStudents'))
    if (!code || !name) {
      setValidationError('Vui lòng nhập mã lớp và tên môn học.')
      return
    }
    if (course && maxStudents !== course.maxStudents && maxStudents < course.memberCount) {
      setValidationError('Sĩ số tối đa không được nhỏ hơn số sinh viên hiện tại.')
      return
    }

    let enrollmentOpenAt = null
    let enrollmentCloseAt = null
    if (customWindow) {
      try {
        const existingOpen = course?.inheritsSemesterWindow === false ? course.enrollmentOpenAt : null
        const existingClose = course?.inheritsSemesterWindow === false ? course.enrollmentCloseAt : null
        enrollmentOpenAt = existingOpen && localOpen === fromVietnamInstant(existingOpen) ? existingOpen : toVietnamInstant(localOpen)
        enrollmentCloseAt = existingClose && localClose === fromVietnamInstant(existingClose) ? existingClose : toVietnamInstant(localClose)
      } catch {
        setValidationError('Vui lòng nhập đủ giờ mở và giờ đóng đăng ký theo giờ Việt Nam.')
        return
      }
      const changed = !sameSemester || enrollmentOpenAt !== course?.enrollmentOpenAt || enrollmentCloseAt !== course?.enrollmentCloseAt
      if (changed && (Date.parse(enrollmentOpenAt) >= Date.parse(enrollmentCloseAt)
        || (selected?.autoArchiveAt && Date.parse(enrollmentCloseAt) > Date.parse(selected.autoArchiveAt)))) {
        setValidationError('Giờ mở đăng ký phải trước giờ đóng và giờ đóng không được sau mốc lưu trữ học kỳ.')
        return
      }
    }
    save.submit({
      code, name, room: room || null, semesterId, lecturerId: lecturer.id, maxStudents, enrollmentOpenAt, enrollmentCloseAt,
      visibilityOverride: permittedVisibility,
    }, onSaved)
  }

  return (
    <FormDialog title={course ? 'Chỉnh sửa lớp' : 'Tạo lớp học'} pending={pending || uncertain || recoveryPending} onDismiss={onDismiss}>
      <form onSubmit={submit}>
        <fieldset disabled={archived || pending || uncertain || recoveryPending} className="grid gap-4">
          <label className="field">
            Học kỳ
            <select required value={selected || sameSemester ? semesterId : ''} onChange={event => {
              const id = event.target.value
              setSemesterChoice(id)
              if (!mayForcePublic(id) && visibility === 'FORCE_PUBLIC') setVisibility('AUTO')
            }}>
              <option value="" disabled>Chọn học kỳ</option>
              {keepCurrentSemester && <option value={course?.semesterId ?? ''}>{course?.semester} (kỳ hiện tại của lớp)</option>}
              {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {semesters.isPending && <p className="text-sm" role="status">Đang tải học kỳ…</p>}
          {semesters.isSuccess && !items.length && !keepCurrentSemester && (
            <p className="text-sm" role="status">Chưa có học kỳ đủ cấu hình để tạo lớp.</p>
          )}
          {semesters.isError && (
            <div className="flex items-center justify-between gap-2" role="alert">
              <p>Chưa tải được danh sách học kỳ.</p>
              <button type="button" className="button secondary small" onClick={() => void semesters.refetch()}>Thử lại</button>
            </div>
          )}
          <ClassAccountPicker role="ROLE_LECTURER" value={lecturer} onChange={setLecturer} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="field">
              Mã lớp
              <input name="code" maxLength={50} defaultValue={course?.code} required />
            </label>
            <label className="field">
              Tên môn học
              <input name="name" maxLength={255} defaultValue={course?.name} required />
            </label>
            <label className="field">
              Phòng học
              <input name="room" maxLength={100} defaultValue={course?.room ?? ''} />
            </label>
            <label className="field">
              Sĩ số tối đa
              <input name="maxStudents" type="number" min={1} max={2147483647} defaultValue={course?.maxStudents ?? 60} required />
            </label>
          </div>

          <fieldset className="bento-inset grid gap-3 p-3">
            <legend className="px-1 text-sm font-bold">Khung thời gian mở đăng ký (giờ Việt Nam)</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={customWindow} onChange={event => setCustomWindow(event.target.checked)} />
              Tùy chỉnh cho lớp này
            </label>
            {customWindow ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="field">
                  Giờ mở đăng ký
                  <input type="datetime-local" step="0.001" required value={localOpen} onChange={event => setOpen(event.target.value)} />
                </label>
                <label className="field">
                  Giờ đóng đăng ký
                  <input type="datetime-local" step="0.001" required value={localClose} onChange={event => setClose(event.target.value)} />
                </label>
              </div>
            ) : (
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div><dt>Giờ mở của học kỳ</dt><dd>{formatVietnamInstant(inheritedOpen) || 'Chưa thiết lập'}</dd></div>
                <div><dt>Giờ đóng của học kỳ</dt><dd>{formatVietnamInstant(inheritedClose) || 'Chưa thiết lập'}</dd></div>
              </dl>
            )}
          </fieldset>
          <label className="field">
            Chế độ đăng ký
            <select value={permittedVisibility} onChange={event => setVisibility(event.target.value as VisibilityOverride)}>
              <option value="AUTO">Tự động theo lịch</option>
              <option value="FORCE_PUBLIC" disabled={!mayForcePublic(semesterId)}>Mở ngay</option>
              <option value="FORCE_PRIVATE">Đóng ngay</option>
            </select>
          </label>
        </fieldset>
        {(uncertain || error) && (
          <p className="error-text mt-3" role="alert">
            {uncertain ? 'Chưa xác nhận được kết quả. Bạn có thể tải lại dữ liệu lớp học hoặc yêu cầu máy chủ hủy thao tác đang chờ.' : error}
          </p>
        )}
        {recoveryError && <p className="error-text mt-3" role="alert">{errorMessage(recoveryError)}</p>}
        {uncertain && !recoveryError && save.recoveryNotice && <p className="error-text mt-3" role="status">{save.recoveryNotice}</p>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" disabled={pending || uncertain || recoveryPending} onClick={onDismiss}>Hủy</button>
          {uncertain ? (
            <>
              <button type="button" className="button secondary" disabled={recoveryPending} onClick={save.recover}>
                Tải lại dữ liệu
              </button>
              <button type="button" className="button primary" disabled={recoveryPending}
                onClick={() => save.cancel(status => {
                  if (status === 'APPLIED') onSaved()
                  else onResolved('Đã hủy yêu cầu trước đó.')
                })}>
                Hủy yêu cầu chưa xác nhận
              </button>
            </>
          ) : (
            <button type="submit" className="button primary" disabled={pending || recoveryPending || !canSave}>
              {pending ? 'Đang lưu…' : course ? 'Lưu thay đổi' : 'Tạo lớp học'}
            </button>
          )}
        </div>
      </form>
    </FormDialog>
  )
}
