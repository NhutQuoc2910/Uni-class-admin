const labels = {
  ACTIVE: 'Đang hoạt động',
  LOCKED: 'Đã khóa',
  ARCHIVED: 'Đã lưu trữ',
} as const

export function StatusBadge({ status }: { status: keyof typeof labels }) {
  return <span className={'status-badge ' + status.toLowerCase()}>{labels[status]}</span>
}
