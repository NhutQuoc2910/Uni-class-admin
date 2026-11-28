import { GraduationCap, LayoutGrid, LogOut, School, UsersRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { setSession, useSession } from '../../services/session'

const links = [
  { href: '/', label: 'Tổng quan', Icon: LayoutGrid },
  { href: '/users', label: 'Tài khoản', Icon: UsersRound },
  { href: '/classes', label: 'Lớp học', Icon: School },
]

export function AdminLayout() {
  const session = useSession()

  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <NavLink className="brand" to="/">
          <span className="brand-mark"><GraduationCap size={21} aria-hidden="true" /></span>
          <span>Uni-Class <small>Quản trị</small></span>
        </NavLink>
        <nav className="primary-nav" aria-label="Điều hướng quản trị">
          {links.map(({ href, label, Icon }) => (
            <NavLink key={href} to={href} end={href === '/'}>
              <Icon size={17} aria-hidden="true" /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="topbar-title">Cổng quản trị</span>
          <div className="topbar-account">
            <span>{session?.user.fullName}</span>
            <button className="button secondary small" type="button" onClick={() => setSession(null)}>
              <LogOut size={16} aria-hidden="true" /> Đăng xuất
            </button>
          </div>
        </header>
        <main className="workspace-content" id="main-content"><Outlet /></main>
      </div>
    </div>
  )
}
