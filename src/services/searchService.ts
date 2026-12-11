import { request } from './api'

export const searchLabels = {
  USER: 'Tài khoản', CLASS: 'Lớp học', ASSIGNMENT: 'Bài tập',
  MATERIAL: 'Học liệu', ANNOUNCEMENT: 'Thông báo', SESSION: 'Phiên điểm danh',
} as const

export interface AdminSearchItem {
  type: keyof typeof searchLabels
  id: string
  title: string
  subtitle: string
}

export function searchAdmin(q: string, signal: AbortSignal) {
  return request<{ items: AdminSearchItem[] }>({ url: '/admin/search', params: { q }, signal })
}

export function searchResultPath(item: AdminSearchItem) {
  const id = encodeURIComponent(item.id)
  switch (item.type) {
    case 'CLASS': return `/classes/${id}`
    case 'USER': return `/users?userId=${id}`
    case 'SESSION': return `/attendance?tab=sessions&sessionId=${id}`
    case 'ASSIGNMENT': return `/academics?tab=assignments&assignmentId=${id}`
    case 'ANNOUNCEMENT':
    case 'MATERIAL': return `/academics?tab=materials&materialId=${id}`
  }
}
