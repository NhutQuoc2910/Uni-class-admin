import { request, type SemesterPage } from './api'
import type { LowAttendanceClassSummary } from './dashboardService'

export type SessionStatus = 'OPEN' | 'CLOSED'

export interface AdminAttendanceSummary {
  openSessionCount: number
  staleOpenSessionCount: number
  closedSessionCount: number
  overallPresentCount: number
  overallExpectedCount: number
  overallAttendanceRate: number | null
  lowAttendanceClassCount: number
  highAbsenceStudentCount: number
  availableSemesters: string[]
}

export interface AdminAttendanceSessionItem {
  sessionId: string
  classId: string
  classCode: string
  className: string
  semester: string
  lecturerName: string
  status: SessionStatus
  createdAt: string
  closedAt: string | null
  presentCount: number
  expectedCount: number
  attendanceRate: number | null
  stale: boolean
}

export interface AdminSessionAttendeeItem {
  studentId: string
  fullName: string
  email: string
  studentCode: string | null
  joinedAt: string | null
  status: 'PRESENT' | 'ABSENT'
  scannedAt: string | null
  deviceId: string | null
  verifiedBssid: string | null
  distanceMeters: number | null
}

export interface AdminAttendanceSessionDetail extends AdminAttendanceSessionItem {
  room: string | null
  absentCount: number
  wifiBssid: string | null
  latitude: number | null
  longitude: number | null
  radiusMeters: number | null
  attendees: AdminSessionAttendeeItem[]
}

export interface AdminStudentAbsenceAlert {
  studentId: string
  fullName: string
  email: string
  studentCode: string | null
  classId: string
  classCode: string
  className: string
  semester: string
  presentCount: number
  eligibleSessionCount: number
  absentCount: number
  absenceRate: number | null
}

export function getAttendanceSummary(semester: string, signal?: AbortSignal) {
  return request<AdminAttendanceSummary>({
    url: '/admin/attendance/summary',
    params: { semester: semester || undefined },
    signal,
  })
}

export function listAttendanceSessions(
  filters: {
    q?: string
    semester?: string
    classId?: string
    status?: SessionStatus | ''
    page?: number
    size?: number
  },
  signal?: AbortSignal,
) {
  return request<SemesterPage<AdminAttendanceSessionItem>>({
    url: '/admin/attendance/sessions',
    params: {
      q: filters.q || undefined,
      semester: filters.semester || undefined,
      classId: filters.classId || undefined,
      status: filters.status || undefined,
      page: filters.page ?? 0,
      size: filters.size ?? 20,
    },
    signal,
  })
}

export function getAttendanceSessionDetail(id: string, signal?: AbortSignal) {
  return request<AdminAttendanceSessionDetail>({
    url: `/admin/attendance/sessions/${encodeURIComponent(id)}`,
    signal,
  })
}

export function closeAttendanceSession(id: string) {
  return request<AdminAttendanceSessionItem>({
    method: 'PUT',
    url: `/admin/attendance/sessions/${encodeURIComponent(id)}/close`,
  })
}

export function listClassAbsenceAlerts(
  filters: { semester?: string; page?: number; size?: number },
  signal?: AbortSignal,
) {
  return request<SemesterPage<LowAttendanceClassSummary>>({
    url: '/admin/attendance/alerts/classes',
    params: {
      semester: filters.semester || undefined,
      page: filters.page ?? 0,
      size: filters.size ?? 20,
    },
    signal,
  })
}

export function listStudentAbsenceAlerts(
  filters: { q?: string; semester?: string; classId?: string; page?: number; size?: number },
  signal?: AbortSignal,
) {
  return request<SemesterPage<AdminStudentAbsenceAlert>>({
    url: '/admin/attendance/alerts/students',
    params: {
      q: filters.q || undefined,
      semester: filters.semester || undefined,
      classId: filters.classId || undefined,
      page: filters.page ?? 0,
      size: filters.size ?? 20,
    },
    signal,
  })
}
