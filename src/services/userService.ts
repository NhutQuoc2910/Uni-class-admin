import { request, type AdminPage } from './api'

export type UserRole = 'ROLE_STUDENT' | 'ROLE_LECTURER'
export type UserStatus = 'ACTIVE' | 'LOCKED'

export interface AdminUser {
  id: string
  fullName: string
  email: string
  studentId?: string | null
  role: UserRole
  status: UserStatus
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

export function setUserStatus(id: string, status: UserStatus) {
  return request<AdminUser>({ method: 'PUT', url: '/admin/users/' + encodeURIComponent(id) + '/status', data: { status } })
}
