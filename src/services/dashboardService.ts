import type { AttendanceSummary } from '../lib/attendance'
import { request, type SemesterPage } from './api'

export interface WeeklyCountPoint {
  weekLabel: string
  count: number
}

export interface DailyAttendancePoint {
  date: string
  sessionCount: number
  presentCount: number
  expectedCount: number
  attendanceRate: number | null
  attendanceSummary?: AttendanceSummary | null
}

export interface ScheduleHeatmapCell {
  dayOfWeek: number
  slot: number
  classCount: number
}

export interface RecentSessionSummary {
  sessionId: string
  classId: string
  classCode: string
  className: string
  lecturerName: string
  status: 'OPEN' | 'CLOSED'
  createdAt: string
  closedAt: string | null
  presentCount: number
  expectedCount: number
  attendanceRate: number | null
}

export interface LowAttendanceClassSummary {
  classId: string
  classCode: string
  className: string
  lecturerName: string
  closedSessionCount: number
  presentCount: number
  expectedCount: number
  attendanceRate: number | null
  absenceRate: number | null
  attendanceSummary?: AttendanceSummary | null
}

export interface AdminOverview {
  userCount: number
  classCount: number
  assignmentCount: number
  submissionCount: number
  studentCount: number
  lecturerCount: number
  activeUserCount: number
  lockedUserCount: number
  activeClassCount: number
  archivedClassCount: number
  materialCount: number
  weeklyNewUsers: WeeklyCountPoint[]
  weeklyActivities: WeeklyCountPoint[]
  overallAttendanceRate: number | null
  overallPresentCount: number
  overallExpectedCount: number
  attendanceSummary?: AttendanceSummary | null
  closedSessionCount: number
  openSessionCount: number
  attendanceTrend: DailyAttendancePoint[]
  scheduleHeatmap: ScheduleHeatmapCell[]
  expectedSubmissionCount: number
  enrolledSubmittedCount: number
  onTimeSubmittedCount: number
  lateSubmittedCount: number
  submissionRate: number | null
  gradedFileSubmissionCount: number
  ungradedSubmissionCount: number
  directGradedCount: number
  gradingRate: number | null
  recentSessions: RecentSessionSummary[]
  lowAttendanceClassCount: number
  lowAttendanceClasses: LowAttendanceClassSummary[]
}

export interface AttendanceRow {
  classId: string
  classCode: string
  className: string
  closedSessionCount: number
  presentCount: number
  expectedCount: number
  attendanceRate: number | null
  attendanceSummary?: AttendanceSummary | null
}

interface AttendanceFilters {
  semesterId?: string
  page: number
  size: number
}

export function getOverview(semesterId?: string, signal?: AbortSignal) {
  return request<AdminOverview>({
    url: '/admin/overview',
    params: { semesterId },
    signal,
  })
}

export function getAttendanceByClass(filters: AttendanceFilters, signal?: AbortSignal) {
  return request<SemesterPage<AttendanceRow>>({ url: '/admin/attendance-by-class', params: filters, signal })
}
