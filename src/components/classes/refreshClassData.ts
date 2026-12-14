import type { QueryClient } from '@tanstack/react-query'

export function refreshClassData(client: QueryClient, classId?: string, refetchType: 'active' | 'none' = 'active') {
  return Promise.all([
    ...[
      'classes', 'semesters', 'overview', 'attendance', 'attendance-summary', 'attendance-alerts', 'admin-search',
      'academics-assignments', 'academics-materials', 'audit-events',
      'academics-summary', 'academics-assignment', 'academics-material', 'attendance-sessions',
      'attendance-session', 'class-schedule-exceptions', 'class-published-grades', 'users', 'user',
    ].map(key =>
      client.invalidateQueries({ queryKey: [key], refetchType }),
    ),
    client.invalidateQueries({ queryKey: classId ? ['class', classId] : ['class'], refetchType }),
  ])
}
