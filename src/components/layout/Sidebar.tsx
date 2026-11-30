import {
  BookOpenText,
  GraduationCap,
  LayoutGrid,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  School,
  UsersRound,
  X,
} from 'lucide-react'
import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { setSession } from '../../services/session'

export const SIDEBAR_STORAGE_KEY = 'uniclass_admin_sidebar'

const links = [
  { href: '/', label: 'Tổng quan', Icon: LayoutGrid },
  { href: '/users', label: 'Tài khoản', Icon: UsersRound },
  { href: '/classes', label: 'Lớp học', Icon: School },
  { href: '/attendance', label: 'Điểm danh QR', Icon: QrCode },
  { href: '/academics', label: 'Học liệu & Bài tập', Icon: BookOpenText },
] as const

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}) {
  useEffect(() => {
    if (!mobileOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, onCloseMobile])

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`sidebar ${mobileOpen ? 'is-mobile-open' : ''}`.trim()}
        aria-label="Thanh điều hướng chính"
      >
        <div className="flex items-center justify-between gap-2">
          <NavLink className="sidebar-brand" to="/" onClick={onCloseMobile}>
            <span className="brand-mark">
              <GraduationCap size={20} aria-hidden="true" />
            </span>
            {!collapsed && (
              <span className="brand-text">
                <strong>UniClass</strong>
                <small>Quản trị viên</small>
              </span>
            )}
          </NavLink>
          {mobileOpen && (
            <button
              type="button"
              className="button secondary small md:hidden"
              aria-label="Đóng menu điều hướng"
              onClick={onCloseMobile}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          className="sidebar-collapse-btn hidden md:flex"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          title={collapsed ? 'Mở rộng' : 'Thu gọn'}
        >
          {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          {!collapsed && <span>Thu gọn</span>}
        </button>

        {!collapsed && <div className="sidebar-section-label">Menu</div>}

        <nav className="primary-nav" aria-label="Điều hướng quản trị">
          {links.map(({ href, label, Icon }) => (
            <NavLink
              key={href}
              to={href}
              end={href === '/'}
              aria-label={label}
              title={collapsed ? label : undefined}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`.trim()}
              onClick={onCloseMobile}
            >
              <Icon size={18} aria-hidden="true" />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          className="sidebar-logout"
          aria-label="Đăng xuất"
          title={collapsed ? 'Đăng xuất' : undefined}
          onClick={() => setSession(null)}
        >
          <LogOut size={18} aria-hidden="true" />
          {!collapsed && <span>Đăng xuất</span>}
        </button>
      </aside>
    </>
  )
}
