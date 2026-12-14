import type { QueryClient } from '@tanstack/react-query'

export function refreshClassData(client: QueryClient, classId?: string, refetchType: 'active' | 'none' = 'active') {
  return Promise.all([
    ...[
      'classes', 'semesters', 'overview', 'attendance', 'attendance-summary', 'attendance-alerts', 'admin-search',
      'academics-assignments', 'academics-materials', 'audit-events',
    ].map(key =>
      client.invalidateQueries({ queryKey: [key], refetchType }),
    ),
    ...(classId ? [client.invalidateQueries({ queryKey: ['class', classId], refetchType })] : []),
  ])
}
