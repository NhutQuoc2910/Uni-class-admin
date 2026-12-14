const labels = {
  ACTIVE: 'Đang hoạt động',
  LOCKED: 'Đã khóa',
  ARCHIVED: 'Đã lưu trữ',
} as const

export function StatusBadge({ status, label }: { status: keyof typeof labels; label?: string }) {
  return <span className={'status-badge ' + status.toLowerCase()}>{label ?? labels[status]}</span>
}
