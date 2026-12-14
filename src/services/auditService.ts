import { request, type AdminPage } from './api'

export interface AdminAuditEvent {
  id: string
  actorId: string
  resourceType: string
  targetId: string
  action: string
  occurredAt: string
  changedFields: string[]
}

export interface AdminAuditFilters {
  from?: string
  to?: string
  resourceType?: string
  action?: string
  actorId?: string
  page: number
}

export function listAuditEvents(params: AdminAuditFilters, signal?: AbortSignal) {
  return request<AdminPage<AdminAuditEvent>>({ url: '/admin/audit-events', params, signal })
}
