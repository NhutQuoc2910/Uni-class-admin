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
}

interface AttendanceFilters {
  semester: string
  page: number
  size: number
}

export function getOverview(semester?: string, signal?: AbortSignal) {
  const trimmed = semester?.trim()
  return request<AdminOverview>({
    url: '/admin/overview',
    params: trimmed ? { semester: trimmed } : undefined,
    signal,
  })
}

export function getAttendanceByClass(filters: AttendanceFilters, signal?: AbortSignal) {
  return request<SemesterPage<AttendanceRow>>({ url: '/admin/attendance-by-class', params: filters, signal })
}
