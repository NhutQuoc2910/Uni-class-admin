export const adminGroups = [
  {
    path: '/attendance',
    label: 'Điểm danh QR',
    pages: [
      { id: 'sessions', label: 'Phiên điểm danh', title: 'Phiên điểm danh QR', subtitle: 'Theo dõi và quản lý các phiên điểm danh.' },
      { id: 'alerts', label: 'Cảnh báo', title: 'Cảnh báo điểm danh', subtitle: 'Theo dõi lớp và sinh viên có tỷ lệ vắng vượt 20%.' },
    ],
  },
  {
    path: '/academics',
    label: 'Học liệu & Bài tập',
    pages: [
      { id: 'assignments', label: 'Bài tập', title: 'Bài tập', subtitle: 'Theo dõi hạn nộp, tiến độ nộp bài và chấm điểm.' },
      { id: 'materials', label: 'Học liệu & Thông báo', title: 'Học liệu & Thông báo', subtitle: 'Tra cứu tệp học liệu và thông báo của các lớp.' },
    ],
  },
] as const

export function resolveAdminGroup(pathname: string) {
  return adminGroups.find(group => group.path === pathname.replace(/\/$/, '').toLowerCase())
}

export function readAdminView<T extends string>(params: URLSearchParams, first: T, second: T): T {
  return params.get('tab') === second ? second : first
}
