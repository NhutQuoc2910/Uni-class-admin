import { afterEach, expect, it, vi } from 'vitest'
import { api } from './api'
import {
  addClassMember, archiveClass, cancelClassWrite, createClass, deleteClass, removeClassMember, restoreClass, updateClass,
  type ClassInput,
} from './classService'

const requestId = '12cf2955-7da2-4370-a6ba-2624530e04e5'
const classInput: ClassInput = {
  code: 'NT118', name: 'Lập trình Web', semesterId: 'term', lecturerId: 'teacher', room: null,
  maxStudents: 30, enrollmentOpenAt: null, enrollmentCloseAt: null, visibilityOverride: 'AUTO',
}

afterEach(() => vi.restoreAllMocks())

it('gửi khóa của đúng yêu cầu trên cả bảy thao tác ghi lớp', async () => {
  const request = vi.spyOn(api, 'request').mockResolvedValue({ data: { success: true } })

  await createClass(classInput, requestId)
  await updateClass('c1', classInput, requestId)
  await archiveClass('c1', requestId)
  await restoreClass('c1', requestId)
  await deleteClass('c1', requestId)
  await addClassMember('c1', { studentId: 's1', allowOverCapacity: false }, requestId)
  await removeClassMember('c1', 's1', requestId)

  expect(request.mock.calls.map(([config]) => [config.method, config.url, config.headers])).toEqual([
    ['POST', '/admin/classes', { 'Idempotency-Key': requestId }],
    ['PUT', '/admin/classes/c1', { 'Idempotency-Key': requestId }],
    ['PUT', '/admin/classes/c1/archive', { 'Idempotency-Key': requestId }],
    ['PUT', '/admin/classes/c1/restore', { 'Idempotency-Key': requestId }],
    ['DELETE', '/admin/classes/c1', { 'Idempotency-Key': requestId }],
    ['POST', '/admin/classes/c1/members', { 'Idempotency-Key': requestId }],
    ['DELETE', '/admin/classes/c1/members/s1', { 'Idempotency-Key': requestId }],
  ])
})

it.each(['CANCELLED', 'APPLIED'])('chấp nhận trạng thái cuối %s cho đúng khóa yêu cầu', async status => {
  const request = vi.spyOn(api, 'request').mockResolvedValue({ data: { success: true, data: status } })

  await expect(cancelClassWrite(requestId)).resolves.toBe(status)
  expect(request).toHaveBeenCalledExactlyOnceWith({
    method: 'PUT', url: `/admin/class-write-requests/${requestId}/cancel`,
  })
})

it('từ chối kết quả hủy không xác định', async () => {
  vi.spyOn(api, 'request').mockResolvedValue({ data: { success: true, data: 'UNKNOWN' } })

  await expect(cancelClassWrite(requestId)).rejects.toThrow('Máy chủ chưa xác nhận kết quả yêu cầu.')
})

it('chỉ gửi body khôi phục khi đã chọn giảng viên thay thế', async () => {
  const intercepted = vi.spyOn(api, 'request').mockResolvedValue({ data: { success: true } })
  await restoreClass('c1', requestId)
  await restoreClass('c1', requestId, 'lecturer-new')
  expect(intercepted.mock.calls.map(([config]) => config.data)).toEqual([undefined, { lecturerId: 'lecturer-new' }])
})
