import { request, type AdminPage } from './api'

export type UserRole = 'ROLE_STUDENT' | 'ROLE_LECTURER'
export type UserStatus = 'ACTIVE' | 'LOCKED'

export interface AdminUser {
  id: string
  fullName: string
  email: string
  studentId?: string | null
  lecturerId?: string | null
  role: UserRole
  status: UserStatus
}

export interface AdminUserDetail extends AdminUser {
  phone?: string | null
  faculty?: string | null
  cohort?: string | null
  educationProgram?: string | null
  academicDegree?: string | null
  academicRank?: string | null
  position?: string | null
  createdAt?: string | null
  enrolledClassCount: number
  teachingClassCount: number
}

interface UserFilters {
  q: string
  role: UserRole | ''
  status: UserStatus | ''
  page: number
}

export function listUsers(filters: UserFilters, signal?: AbortSignal) {
  return request<AdminPage<AdminUser>>({
    url: '/admin/users',
    params: { ...filters, role: filters.role || undefined, status: filters.status || undefined },
    signal,
  })
}

export function getUserDetail(id: string, signal?: AbortSignal) {
  return request<AdminUserDetail>({
    url: `/admin/users/${encodeURIComponent(id)}`,
    signal,
  })
}

export function setUserStatus(id: string, status: UserStatus) {
  return request<AdminUser>({
    method: 'PUT',
    url: `/admin/users/${encodeURIComponent(id)}/status`,
    data: { status },
  })
}
