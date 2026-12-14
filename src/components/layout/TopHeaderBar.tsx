import { AdminQuickSearch } from './AdminQuickSearch'
import { Menu, Moon, Sun } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useTheme } from '../../context/ThemeContext'
import { useSession } from '../../services/session'
import { readAdminView, resolveAdminGroup } from './adminNavigation'

interface HeaderMeta {
  title: string
  subtitle: string
}

function resolveHeaderMeta(pathname: string, search: string): HeaderMeta {
  if (pathname === '/') {
    return {
      title: 'Tổng quan hệ thống',
      subtitle: 'Theo dõi vận hành lớp học, chuyên cần và học vụ toàn trường.',
    }
  }
  if (pathname.startsWith('/users')) {
    return {
      title: 'Quản lý tài khoản',
      subtitle: 'Tra cứu hồ sơ sinh viên, giảng viên và trạng thái truy cập.',
    }
  }
  if (pathname === '/audit-events') {
    return { title: 'Nhật ký quản trị', subtitle: 'Tra cứu thao tác quản trị theo thời điểm, dữ liệu và người thực hiện.' }
  }
  if (pathname === '/academic-units') {
    return { title: 'Danh mục học vụ', subtitle: 'Quản lý ngành học, khoa và bộ môn dùng khi cấp tài khoản.' }
  }
  if (pathname === '/semesters') {
    return { title: 'Quản lý học kỳ', subtitle: 'Thiết lập thời gian học, đăng ký và lưu trữ.' }
  }
  if (/^\/classes\/[^/]+$/.test(pathname)) {
    return {
      title: 'Chi tiết lớp học',
      subtitle: 'Thông tin lớp, chuyên cần thành viên, lịch học và vòng đời lớp.',
    }
  }
  if (pathname.startsWith('/classes')) {
    return {
      title: 'Quản lý lớp học',
      subtitle: 'Xem danh sách học phần, sĩ số và trạng thái lưu trữ.',
    }
  }
  const group = resolveAdminGroup(pathname)
  if (group) {
    const [first, second] = group.pages
    return readAdminView(new URLSearchParams(search), first.id, second.id) === second.id ? second : first
  }
  return {
    title: 'Không tìm thấy trang',
    subtitle: 'Đường dẫn bạn truy cập không tồn tại trong hệ thống quản trị.',
  }
}

function getInitials(fullName?: string): string {
  if (!fullName) return 'AD'
  const parts = fullName.trim().split(/\s+/)
  const last = parts[parts.length - 1]
  return last ? last.charAt(0).toUpperCase() : 'AD'
}

export function TopHeaderBar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { pathname, search } = useLocation()
  const { theme, toggleTheme } = useTheme()
  const session = useSession()
  const meta = resolveHeaderMeta(pathname, search)
  const isDark = theme === 'dark'

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="button secondary small mobile-menu-btn"
          aria-label="Mở menu điều hướng"
          onClick={onOpenMobile}
        >
          <Menu size={18} aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate">{meta.title}</h1>
          <p className="topbar-subtitle truncate">{meta.subtitle}</p>
        </div>
      </div>

      <div className="topbar-right">
        <AdminQuickSearch key={pathname + search} />
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label="Giao diện Midnight Dark"
          title={isDark ? 'Chuyển sang Nordic Light' : 'Chuyển sang Midnight Dark'}
          className="theme-switch"
          onClick={toggleTheme}
        >
          <span className={`theme-switch-thumb ${isDark ? 'is-dark' : ''}`.trim()}>
            {isDark ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
          </span>
          <span className="text-xs font-bold pr-1.5 hidden sm:inline">
            {isDark ? 'Midnight' : 'Nordic'}
          </span>
        </button>

        <div className="account-chip">
          <span className="account-avatar" aria-hidden="true">
            {getInitials(session?.user.fullName)}
          </span>
          <div className="account-meta">
            <strong>{session?.user.fullName || 'Quản trị viên'}</strong>
            <small>Quản trị viên</small>
          </div>
        </div>
      </div>
    </header>
  )
}
