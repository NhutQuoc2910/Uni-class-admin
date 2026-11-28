import { request, type SemesterPage } from './api'

export interface AdminOverview {
  userCount: number
  classCount: number
  assignmentCount: number
  submissionCount: number
}

export interface AttendanceRow {
  classId: string
  classCode: string
  className: string
  closedSessionCount: number
  presentCount: number
  expectedCount: number
  attendanceRate: number | null
}

interface AttendanceFilters {
  semester: string
  page: number
  size: number
}

export function getOverview(signal?: AbortSignal) {
  return request<AdminOverview>({ url: '/admin/overview', signal })
}

export function getAttendanceByClass(filters: AttendanceFilters, signal?: AbortSignal) {
  return request<SemesterPage<AttendanceRow>>({ url: '/admin/attendance-by-class', params: filters, signal })
}
