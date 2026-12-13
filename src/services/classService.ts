import { request, type SemesterPage } from './api'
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
  lecturerId: string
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

export function archiveClass(id: string) {
  return request<AdminClass>({ method: 'PUT', url: `/admin/classes/${encodeURIComponent(id)}/archive` })
}

export function restoreClass(id: string) {
  return request<AdminClass>({ method: 'PUT', url: `/admin/classes/${encodeURIComponent(id)}/restore` })
}

export function createClass(input: ClassInput) {
  return request<AdminClass>({ method: 'POST', url: '/admin/classes', data: input })
}

export function updateClass(id: string, input: ClassInput) {
  return request<AdminClass>({ method: 'PUT', url: `/admin/classes/${encodeURIComponent(id)}`, data: input })
}

export function deleteClass(id: string) {
  return request<void>({ method: 'DELETE', url: `/admin/classes/${encodeURIComponent(id)}` })
}

export function addClassMember(id: string, input: { studentId: string; allowOverCapacity: boolean }) {
  return request<void>({ method: 'POST', url: `/admin/classes/${encodeURIComponent(id)}/members`, data: input })
}

export function removeClassMember(id: string, studentId: string) {
  return request<void>({
    method: 'DELETE', url: `/admin/classes/${encodeURIComponent(id)}/members/${encodeURIComponent(studentId)}`,
  })
}
