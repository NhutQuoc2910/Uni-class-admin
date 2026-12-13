import { request } from './api'

export type SemesterStatus = 'UPCOMING' | 'ACTIVE' | 'ARCHIVED'

export interface SemesterInput {
  name: string
  startDate: string
  endDate: string
  enrollmentOpenAt: string
  enrollmentCloseAt: string
  autoArchiveAt: string
}

export interface AdminSemester {
  id: string
  name: string
  startDate: string | null
  endDate: string | null
  enrollmentOpenAt: string | null
  enrollmentCloseAt: string | null
  autoArchiveAt: string | null
  archivedAt: string | null
  status: SemesterStatus
  effectiveStatus: SemesterStatus
  classCount: number
  activeClassCount: number
  requiresConfiguration: boolean
  defaultSelected: boolean
}

export interface SemesterArchiveResult {
  archivedClassCount: number
  closedSessionCount: number
}

interface SemesterFilters {
  status?: SemesterStatus
  selectableOnly?: boolean
}

const semestersUrl = '/admin/semesters'
const semesterUrl = (id: string) => `${semestersUrl}/${encodeURIComponent(id)}`

export function listSemesters(filters: SemesterFilters = {}, signal?: AbortSignal) {
  return request<AdminSemester[]>({ url: semestersUrl, params: filters, signal })
}

export function createSemester(input: SemesterInput) {
  return request<AdminSemester>({ method: 'POST', url: semestersUrl, data: input })
}

export function updateSemester(id: string, input: SemesterInput) {
  return request<AdminSemester>({ method: 'PUT', url: semesterUrl(id), data: input })
}

export function archiveSemester(id: string) {
  return request<SemesterArchiveResult>({ method: 'POST', url: `${semesterUrl(id)}/archive` })
}

export function deleteSemester(id: string) {
  return request<void>({ method: 'DELETE', url: semesterUrl(id) })
}
