import type { EnrollmentVisibility } from '../../services/classService'

export function ClassEnrollmentBadge({ visibility }: { visibility: EnrollmentVisibility }) {
  if (visibility === 'PUBLIC') return <span className="status-badge active">Công khai</span>
  return visibility === 'PRIVATE' ? <span className="status-badge archived">Riêng tư</span> : '—'
}
