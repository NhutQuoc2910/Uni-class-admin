import { useState } from 'react'
import { errorMessage, responseCode } from '../../services/api'
import { addClassMember, getClassDetail, type AdminClassDetail } from '../../services/classService'
import { FormDialog } from '../common/FormDialog'
import { ClassAccountPicker, type AccountChoice } from './ClassAccountPicker'
import { classFormWrite, useClassWrite } from './useClassWrite'

export function ClassMemberDialog({ course, onAdded, onDismiss, onResolved }: {
  course: AdminClassDetail
  onAdded: () => void
  onDismiss: () => void
  onResolved: (notice: string) => void
}) {
  const [student, setStudent] = useState<AccountChoice | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [capacityConflict, setCapacityConflict] = useState(false)
  const add = useClassWrite<{ studentId: string; allowOverCapacity: boolean }>({
    mutationKey: [classFormWrite.addMember, course.id],
    classId: course.id,
    send: (input, requestId) => addClassMember(course.id, input, requestId),
    verify: async ({ studentId }, signal) => {
      const detail = await getClassDetail(course.id, signal)
      if (detail.id !== course.id) throw new Error('Phản hồi không khớp lớp đã thao tác.')
      const verified = !!detail.members?.some(member => member.studentId === studentId)
      const notice = verified
        ? 'Sinh viên đã có trong lớp.'
        : 'Chưa tìm thấy sinh viên đã chọn trong danh sách lớp vừa tải.'
      return { notice }
    },
  })
  const full = course.memberCount >= course.maxStudents || capacityConflict
  const archived = course.status === 'ARCHIVED'
  const { pending, uncertain, recoveryPending, recoveryError } = add

  return (
    <FormDialog title="Thêm sinh viên" pending={pending || uncertain || recoveryPending} onDismiss={onDismiss}>
      <form onSubmit={event => {
        event.preventDefault()
        if (archived || !student || pending || uncertain || recoveryPending || (full && !confirmed)) return
        add.submit({ studentId: student.id, allowOverCapacity: full && confirmed }, onAdded, error => {
          if (responseCode(error) === 40904) {
            setCapacityConflict(true)
            setConfirmed(false)
          }
        })
      }}>
        <fieldset disabled={archived || pending || uncertain || recoveryPending} className="grid gap-3">
          <ClassAccountPicker role="ROLE_STUDENT" value={student} onChange={account => {
            setStudent(account)
            setConfirmed(false)
            add.reset()
          }} />
          {full && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
              Cho phép vượt sĩ số tối đa
            </label>
          )}
        </fieldset>
        {(uncertain || add.error) && (
          <p className="error-text mt-3" role="alert">
            {uncertain ? 'Chưa xác nhận được kết quả. Bạn có thể tải lại danh sách sinh viên hoặc yêu cầu máy chủ hủy thao tác đang chờ.'
              : responseCode(add.error) === 40904 ? 'Lớp đã đủ sĩ số. Hãy xác nhận nếu vẫn muốn thêm sinh viên.'
                : errorMessage(add.error)}
          </p>
        )}
        {recoveryError && <p className="error-text mt-3" role="alert">{errorMessage(recoveryError)}</p>}
        {uncertain && !recoveryError && add.recoveryNotice && <p className="error-text mt-3" role="status">{add.recoveryNotice}</p>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" disabled={pending || uncertain || recoveryPending} onClick={onDismiss}>Hủy</button>
          {uncertain ? (
            <>
              <button type="button" className="button secondary" disabled={recoveryPending} onClick={add.recover}>
                Tải lại dữ liệu
              </button>
              <button type="button" className="button primary" disabled={recoveryPending}
                onClick={() => add.cancel(status => {
                  if (status === 'APPLIED') onAdded()
                  else onResolved('Đã hủy yêu cầu trước đó.')
                })}>
                Hủy yêu cầu chưa xác nhận
              </button>
            </>
          ) : (
            <button type="submit" className="button primary" disabled={archived || !student || pending || recoveryPending || (full && !confirmed)}>
              {pending ? 'Đang thêm…' : 'Thêm sinh viên'}
            </button>
          )}
        </div>
      </form>
    </FormDialog>
  )
}
