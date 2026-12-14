import { request, type AdminPage } from './api'
import type { UserRole } from './userService'

export type AcademicUnitStatus = 'ACTIVE' | 'ARCHIVED'

export interface AcademicUnitInput {
  name: string
  facultyName?: string
  educationProgram?: string
}

export interface AcademicUnit {
  key: string
  code: string
  name: string
  role: UserRole
  facultyName?: string | null
  educationProgram?: string | null
  lifecycleStatus: AcademicUnitStatus
}

interface AcademicUnitFilters {
  role?: UserRole
  lifecycleStatus?: AcademicUnitStatus
  page?: number
  size?: number
}

export function listAcademicUnits(params: AcademicUnitFilters, signal?: AbortSignal) {
  return request<AdminPage<AcademicUnit>>({ url: '/admin/academic-units', params, signal })
}

export function createAcademicUnit(data: AcademicUnitInput & { role: UserRole }) {
  return request<AcademicUnit>({ method: 'POST', url: '/admin/academic-units', data })
}

export function updateAcademicUnit(key: string, data: Partial<AcademicUnitInput>) {
  return request<AcademicUnit>({
    method: 'PATCH', url: `/admin/academic-units/${encodeURIComponent(key)}`, data,
  })
}

export function setUnitArchived(key: string, archived: boolean) {
  return request<AcademicUnit>({
    method: 'PUT', url: `/admin/academic-units/${encodeURIComponent(key)}/${archived ? 'archive' : 'restore'}`,
  })
}
