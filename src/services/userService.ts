import { request, type AdminPage } from './api'

export type UserRole = 'ROLE_STUDENT' | 'ROLE_LECTURER'
export type UserStatus = 'ACTIVE' | 'LOCKED'
export type UserLifecycleStatus = UserStatus | 'ARCHIVED'

export interface AdminUser {
  id: string
  fullName: string
  email: string
  studentId?: string | null
  lecturerId?: string | null
  role: UserRole
  status: UserStatus
  lifecycleStatus?: UserLifecycleStatus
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
  status?: UserStatus | ''
  lifecycleStatus?: UserLifecycleStatus
  page: number
}

export interface CreateUserInput {
  fullName: string
  email: string
  phone?: string
  password: string
  role: UserRole
  academicUnitKey: string
}

export interface UpdateUserInput {
  fullName?: string
  phone?: string | null
  academicDegree?: string | null
  academicRank?: string | null
  position?: string | null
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

export function deleteUser(id: string) {
  return request<void>({ method: 'DELETE', url: `/admin/users/${encodeURIComponent(id)}` })
}

export function setUserStatus(id: string, status: UserStatus) {
  return request<AdminUser>({
    method: 'PUT',
    url: `/admin/users/${encodeURIComponent(id)}/status`,
    data: { status },
  })
}

export function createUser(data: CreateUserInput) {
  return request<AdminUserDetail>({ method: 'POST', url: '/admin/users', data })
}

export function updateUser(id: string, data: UpdateUserInput) {
  return request<AdminUserDetail>({ method: 'PATCH', url: `/admin/users/${encodeURIComponent(id)}`, data })
}

export function setUserArchived(id: string, archived: boolean) {
  return request<AdminUser>({
    method: 'PUT',
    url: `/admin/users/${encodeURIComponent(id)}/${archived ? 'archive' : 'restore'}`,
  })
}
