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

export interface AdminClassDetail extends AdminClass {
  room: string | null
  attendance: AttendanceRow
}

interface ClassFilters {
  q: string
  semester: string
  status: ClassStatus | ''
  page: number
}

export function listClasses(filters: ClassFilters, signal?: AbortSignal) {
  return request<SemesterPage<AdminClass>>({
    url: '/admin/classes', params: { ...filters, status: filters.status || undefined }, signal,
  })
}

export function getClassDetail(id: string, signal?: AbortSignal) {
  return request<AdminClassDetail>({ url: '/admin/classes/' + encodeURIComponent(id), signal })
}

export function archiveClass(id: string) {
  return request<AdminClass>({ method: 'PUT', url: '/admin/classes/' + encodeURIComponent(id) + '/archive' })
}
