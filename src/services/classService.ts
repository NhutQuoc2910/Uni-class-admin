import type { AttendanceSummary } from '../lib/attendance'
import { request, type AdminPage, type SemesterPage } from './api'
import type { AttendanceRow } from './dashboardService'

export type ClassStatus = 'ACTIVE' | 'ARCHIVED'
export type EnrollmentVisibility = 'PUBLIC' | 'PRIVATE'
export type VisibilityOverride = 'AUTO' | 'FORCE_PUBLIC' | 'FORCE_PRIVATE'

export interface AdminClass {
  id: string
  code: string
  name: string
  semester: string
  lecturerName: string
  status: ClassStatus
  memberCount: number
  semesterId: string | null
  lecturerId: string | null
  room: string | null
  maxStudents: number
  effectiveVisibility: EnrollmentVisibility
  visibilityOverride: VisibilityOverride
  enrollmentOpenAt: string | null
  enrollmentCloseAt: string | null
  inheritsSemesterWindow: boolean
}

export interface AdminClassSchedule {
  id: string
  dayOfWeek: number
  startTime: string
  endTime: string
  room: string | null
  startDate: string
  endDate: string
}

export interface AdminClassMember {
  studentId: string
  fullName: string
  email: string
  studentCode: string | null
  joinedAt: string | null
  presentCount: number
  eligibleSessionCount: number
  absenceRate: number | null
  absenceWarning: boolean
  attendanceSummary?: AttendanceSummary | null
}

export interface AdminClassDetail extends AdminClass {
  attendance: AttendanceRow
  inviteCode?: string | null
  createdAt?: string | null
  assignmentCount?: number
  materialCount?: number
  openSessionCount?: number
  schedules?: AdminClassSchedule[]
  members?: AdminClassMember[]
}

export interface AdminScheduleException {
  id: string
  originalDate: string | null
  occurrenceDate: string | null
  exceptionType: 'CANCELLED' | 'MAKEUP' | 'MODIFIED'
  startTime: string | null
  endTime: string | null
  room: string | null
  reason: string | null
}

export interface AdminPublishedGrade {
  assignmentId: string
  assignmentTitle: string
  studentId: string
  studentCode: string | null
  fullName: string
  score: number
  feedback: string | null
  submittedAt: string
}

export interface ClassInput {
  code: string
  name: string
  semesterId: string
  lecturerId: string
  room: string | null
  maxStudents: number
  enrollmentOpenAt: string | null
  enrollmentCloseAt: string | null
  visibilityOverride: VisibilityOverride
}

interface ClassFilters {
  q: string
  semester?: string
  semesterId?: string
  status: ClassStatus | ''
  page: number
}

export function listClasses(filters: ClassFilters, signal?: AbortSignal) {
  return request<SemesterPage<AdminClass>>({
    url: '/admin/classes',
    params: { ...filters, status: filters.status || undefined },
    signal,
  })
}

export function getClassDetail(id: string, signal?: AbortSignal) {
  return request<AdminClassDetail>({ url: `/admin/classes/${encodeURIComponent(id)}`, signal })
}

export function listClassScheduleExceptions(id: string, page: number, signal?: AbortSignal) {
  return request<AdminPage<AdminScheduleException>>({
    url: `/admin/classes/${encodeURIComponent(id)}/schedule-exceptions`, params: { page }, signal,
  })
}

export function listClassPublishedGrades(id: string, filters: { page: number; q?: string; studentId?: string }, signal?: AbortSignal) {
  return request<AdminPage<AdminPublishedGrade>>({
    url: `/admin/classes/${encodeURIComponent(id)}/published-grades`, params: filters, signal,
  })
}

function writeHeaders(requestId: string) {
  return { 'Idempotency-Key': requestId }
}

export function archiveClass(id: string, requestId: string) {
  return request<AdminClass>({
    method: 'PUT', url: `/admin/classes/${encodeURIComponent(id)}/archive`, headers: writeHeaders(requestId),
  })
}

export function restoreClass(id: string, requestId: string, lecturerId?: string) {
  return request<AdminClass>({
    method: 'PUT', url: `/admin/classes/${encodeURIComponent(id)}/restore`, headers: writeHeaders(requestId),
    ...(lecturerId && { data: { lecturerId } }),
  })
}

export function createClass(input: ClassInput, requestId: string) {
  return request<AdminClass>({ method: 'POST', url: '/admin/classes', data: input, headers: writeHeaders(requestId) })
}

export function updateClass(id: string, input: ClassInput, requestId: string) {
  return request<AdminClass>({
    method: 'PUT', url: `/admin/classes/${encodeURIComponent(id)}`, data: input, headers: writeHeaders(requestId),
  })
}

export function deleteClass(id: string, requestId: string) {
  return request<void>({ method: 'DELETE', url: `/admin/classes/${encodeURIComponent(id)}`, headers: writeHeaders(requestId) })
}

export function addClassMember(id: string, input: { studentId: string; allowOverCapacity: boolean }, requestId: string) {
  return request<void>({
    method: 'POST', url: `/admin/classes/${encodeURIComponent(id)}/members`, data: input, headers: writeHeaders(requestId),
  })
}

export function removeClassMember(id: string, studentId: string, requestId: string) {
  return request<void>({
    method: 'DELETE', url: `/admin/classes/${encodeURIComponent(id)}/members/${encodeURIComponent(studentId)}`,
    headers: writeHeaders(requestId),
  })
}

export async function cancelClassWrite(requestId: string) {
  const result = await request<unknown>({
    method: 'PUT', url: `/admin/class-write-requests/${encodeURIComponent(requestId)}/cancel`,
  })
  if (result !== 'CANCELLED' && result !== 'APPLIED') throw new Error('Máy chủ chưa xác nhận kết quả yêu cầu.')
  return result
}
