import { request, type SemesterPage } from './api'

export function deleteAssignment(id: string) {
  return request<void>({ method: 'DELETE', url: `/admin/academics/assignments/${encodeURIComponent(id)}` })
}

export function deleteMaterial(id: string) {
  return request<void>({ method: 'DELETE', url: `/admin/academics/materials/${encodeURIComponent(id)}` })
}

export type AssignmentStatus = 'OPEN' | 'OVERDUE'
export type SubmissionState = 'ON_TIME' | 'LATE' | 'DIRECT_GRADED' | 'NOT_SUBMITTED'
export type MaterialCategory = 'FILE' | 'ANNOUNCEMENT' | 'URGENT_ANNOUNCEMENT'

export interface AdminAcademicsSummary {
  assignmentCount: number
  openAssignmentCount: number
  overdueAssignmentCount: number
  expectedSubmissionCount: number
  enrolledSubmittedCount: number
  onTimeSubmittedCount: number
  lateSubmittedCount: number
  submissionRate: number | null
  actualSubmissionCount: number
  gradedFileSubmissionCount: number
  ungradedSubmissionCount: number
  directGradedCount: number
  gradingRate: number | null
  materialCount: number
  fileMaterialCount: number
  announcementCount: number
  urgentAnnouncementCount: number
}

export interface AdminAssignmentItem {
  id: string
  classId: string
  classCode: string
  className: string
  semester: string
  lecturerName: string
  title: string
  deadline: string
  createdAt: string
  status: AssignmentStatus
  hasAttachment: boolean
  expectedCount: number
  enrolledSubmittedCount: number
  onTimeSubmittedCount: number
  lateSubmittedCount: number
  submissionRate: number | null
  actualSubmissionCount: number
  gradedFileSubmissionCount: number
  ungradedSubmissionCount: number
  directGradedCount: number
  gradingRate: number | null
  averageScore: number | null
}

export interface AdminAssignmentSubmissionItem {
  submissionId: string | null
  studentId: string
  fullName: string
  email: string
  studentCode: string | null
  enrolled: boolean
  submissionState: SubmissionState
  submittedAt: string | null
  fileUrl: string | null
  fileExternalLink: boolean
  score: number | null
  feedback: string | null
}

export interface AdminAssignmentDetail extends AdminAssignmentItem {
  description: string | null
  attachmentUrl: string | null
  attachmentExternalLink: boolean
  submissions: AdminAssignmentSubmissionItem[]
}

export interface AdminMaterialItem {
  id: string
  classId: string
  classCode: string
  className: string
  semester: string
  lecturerName: string
  title: string
  category: MaterialCategory
  fileType: string
  createdAt: string
  downloadUrl: string | null
  externalLink: boolean
  announcementContent: string | null
}

export function getAcademicsSummary(
  filters: { semesterId?: string; classId?: string } = {},
  signal?: AbortSignal,
) {
  return request<AdminAcademicsSummary>({
    url: '/admin/academics/summary',
    params: {
      semesterId: filters.semesterId || undefined,
      classId: filters.classId || undefined,
    },
    signal,
  })
}

export function listAssignments(
  filters: {
    q?: string
    semesterId?: string
    classId?: string
    status?: AssignmentStatus | ''
    hasUngraded?: boolean
    page?: number
    size?: number
  },
  signal?: AbortSignal,
) {
  return request<SemesterPage<AdminAssignmentItem>>({
    url: '/admin/academics/assignments',
    params: {
      q: filters.q || undefined,
      semesterId: filters.semesterId || undefined,
      classId: filters.classId || undefined,
      status: filters.status || undefined,
      hasUngraded: filters.hasUngraded === undefined ? undefined : filters.hasUngraded,
      page: filters.page ?? 0,
      size: filters.size ?? 20,
    },
    signal,
  })
}

export function getAssignmentDetail(id: string, signal?: AbortSignal) {
  return request<AdminAssignmentDetail>({
    url: `/admin/academics/assignments/${encodeURIComponent(id)}`,
    signal,
  })
}

export function getMaterialDetail(id: string, signal?: AbortSignal) {
  return request<AdminMaterialItem>({ url: `/admin/academics/materials/${encodeURIComponent(id)}`, signal })
}

export function listMaterials(
  filters: {
    q?: string
    semesterId?: string
    classId?: string
    category?: MaterialCategory | ''
    page?: number
    size?: number
  },
  signal?: AbortSignal,
) {
  return request<SemesterPage<AdminMaterialItem>>({
    url: '/admin/academics/materials',
    params: {
      q: filters.q || undefined,
      semesterId: filters.semesterId || undefined,
      classId: filters.classId || undefined,
      category: filters.category || undefined,
      page: filters.page ?? 0,
      size: filters.size ?? 20,
    },
    signal,
  })
}
