import { request, type SemesterPage } from './api'
import type { AttendanceRow } from './dashboardService'

export type ClassStatus = 'ACTIVE' | 'ARCHIVED'

export interface AdminClass {
  id: string
  code: string
  name: string
  semester: string
  lecturerName: string
  status: ClassStatus
  memberCount: number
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
  room: string | null
  attendance: AttendanceRow
  inviteCode?: string | null
  createdAt?: string | null
  assignmentCount?: number
  materialCount?: number
  openSessionCount?: number
  schedules?: AdminClassSchedule[]
  members?: AdminClassMember[]
}

interface ClassFilters {
  q: string
  semester: string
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
