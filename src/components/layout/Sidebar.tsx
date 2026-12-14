import {
  BookOpenText,
  CalendarRange,
  ChevronDown,
  GraduationCap,
  History,
  LibraryBig,
  LayoutGrid,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  School,
  UsersRound,
  X,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { setSession } from '../../services/session'
import { ConfirmAction } from '../common/ConfirmAction'
import { adminGroups, readAdminView, resolveAdminGroup } from './adminNavigation'

export const SIDEBAR_STORAGE_KEY = 'uniclass_admin_sidebar'

const links = [
  { href: '/', label: 'Tổng quan', Icon: LayoutGrid },
  { href: '/users', label: 'Tài khoản', Icon: UsersRound },
  { href: '/academic-units', label: 'Danh mục học vụ', Icon: LibraryBig },
  { href: '/semesters', label: 'Học kỳ', Icon: CalendarRange },
  { href: '/classes', label: 'Lớp học', Icon: School },
  { href: '/audit-events', label: 'Nhật ký quản trị', Icon: History },
] as const

const groupIcons = { '/attendance': QrCode, '/academics': BookOpenText }
type GroupPath = keyof typeof groupIcons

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
  const { pathname, search, key: locationKey } = useLocation()
  const [groupOverride, setGroupOverride] = useState<{ locationKey: string; path: GroupPath | null } | null>(null)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const navigationRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!mobileOpen || confirmLogout) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, confirmLogout, onCloseMobile])

  const isCollapsedDesktop = collapsed && !mobileOpen
  const currentGroup = resolveAdminGroup(pathname)?.path
  const params = new URLSearchParams(search)
  const expandedGroup = groupOverride?.locationKey === locationKey ? groupOverride.path : currentGroup

  useLayoutEffect(() => {
    const navigation = navigationRef.current
    if (!navigation) return

    function positionIndicator() {
      const activeItem = navigation?.querySelector<HTMLElement>('.nav-item.active')
      if (activeItem) {
        const center = activeItem.offsetTop + activeItem.offsetHeight / 2
        navigation?.style.setProperty('--active-nav-center', `${center}px`)
      }
      navigation?.toggleAttribute('data-active-indicator', Boolean(activeItem))
    }

    positionIndicator()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(positionIndicator)
    for (const item of navigation.children) observer.observe(item)
    return () => observer.disconnect()
  }, [pathname, expandedGroup, isCollapsedDesktop])

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 backdrop-blur-[2px] md:hidden animate-[uniclass-backdrop-in_200ms_ease-out_both]"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`sidebar ${isCollapsedDesktop ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`.trim()}
        aria-label="Thanh điều hướng chính"
      >
        <div className="sidebar-header">
          {isCollapsedDesktop ? (
            <button
              type="button"
              className="sidebar-collapsed-toggle hidden md:grid"
              onClick={onToggleCollapse}
              aria-label="Mở rộng thanh bên"
              title="Mở rộng thanh bên"
            >
              <span className="sidebar-collapsed-logo brand-mark" aria-hidden="true">
                <GraduationCap size={20} />
              </span>
              <span className="sidebar-collapsed-expand" aria-hidden="true">
                <PanelLeftOpen size={19} />
              </span>
            </button>
          ) : (
            <NavLink className="sidebar-brand" to="/" onClick={onCloseMobile}>
              <span className="brand-mark">
                <GraduationCap size={20} aria-hidden="true" />
              </span>
              <span className="brand-text sidebar-label">
                <strong>UniClass</strong>
                <small>Quản trị viên</small>
              </span>
            </NavLink>
          )}

          {!isCollapsedDesktop && (
            <button
              type="button"
              className="sidebar-toggle-btn hidden md:inline-flex"
              onClick={onToggleCollapse}
              aria-label="Thu gọn thanh bên"
              title="Thu gọn thanh bên"
            >
              <PanelLeftClose size={18} aria-hidden="true" />
            </button>
          )}

          {mobileOpen && (
            <button
              type="button"
              className="button secondary small md:hidden shrink-0"
              aria-label="Đóng menu điều hướng"
              onClick={onCloseMobile}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="sidebar-section-label" aria-hidden={isCollapsedDesktop}>
          Menu
        </div>

        <nav ref={navigationRef} className="primary-nav" aria-label="Điều hướng quản trị">
          {links.map(({ href, label, Icon }) => (
            <NavLink
              key={href}
              to={href}
              end={href === '/'}
              aria-label={label}
              data-tooltip={label}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`.trim()}
              onClick={onCloseMobile}
            >
              <Icon size={18} className="shrink-0" aria-hidden="true" />
              <span className="sidebar-label" aria-hidden={isCollapsedDesktop}>
                {label}
              </span>
            </NavLink>
          ))}
          {adminGroups.map(({ path, label, pages: [first, second] }) => {
            const Icon = groupIcons[path]
            const isCurrentGroup = currentGroup === path
            const isExpanded = !isCollapsedDesktop && expandedGroup === path
            const activePage = isCurrentGroup ? readAdminView(params, first.id, second.id) : null
            const groupId = `sidebar${path.replace('/', '-')}`

            return (
              <div key={path} className="sidebar-nav-group">
                <button
                  type="button"
                  className={`nav-item nav-disclosure${isCurrentGroup ? ' active' : ''}`}
                  aria-label={label}
                  aria-expanded={isExpanded}
                  aria-controls={groupId}
                  data-tooltip={label}
                  onClick={() => {
                    if (isCollapsedDesktop) onToggleCollapse()
                    setGroupOverride({ locationKey, path: isExpanded ? null : path })
                  }}
                >
                  <Icon size={18} className="shrink-0" aria-hidden="true" />
                  <span className="sidebar-label" aria-hidden={isCollapsedDesktop}>{label}</span>
                  {!isCollapsedDesktop && <ChevronDown size={15} className="sidebar-disclosure-icon" aria-hidden="true" />}
                </button>
                <ul id={groupId} className="sidebar-subnav" hidden={!isExpanded}>
                  {[first, second].map(page => {
                    const next = isCurrentGroup ? new URLSearchParams(params) : new URLSearchParams()
                    if (params.has('semesterId')) {
                      next.set('semesterId', params.get('semesterId') ?? '')
                      next.delete('semester')
                    } else if (params.has('semester')) {
                      next.set('semester', params.get('semester') ?? '')
                    }
                    for (const detail of ['assignmentId', 'materialId', 'sessionId']) next.delete(detail)
                    if (page.id === second.id) next.set('tab', page.id)
                    else next.delete('tab')

                    return (
                      <li key={page.id}>
                        <Link
                          className="sidebar-child-link"
                          aria-current={page.id === activePage ? 'page' : undefined}
                          to={{ pathname: path, search: next.toString() }}
                          onClick={onCloseMobile}
                        >
                          {page.label}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </nav>

        <button
          type="button"
          className="sidebar-logout"
          aria-label="Đăng xuất"
          data-tooltip="Đăng xuất"
          onClick={() => setConfirmLogout(true)}
        >
          <LogOut size={18} className="shrink-0" aria-hidden="true" />
          <span className="sidebar-label" aria-hidden={isCollapsedDesktop}>
            Đăng xuất
          </span>
        </button>
      </aside>
      {confirmLogout && (
        <ConfirmAction
          title="Đăng xuất"
          confirmLabel="Đăng xuất"
          onDismiss={() => setConfirmLogout(false)}
          onConfirm={() => {
            setConfirmLogout(false)
            setSession(null)
          }}
        >
          Bạn có muốn đăng xuất khỏi UniClass Admin?
        </ConfirmAction>
      )}
    </>
  )
}
