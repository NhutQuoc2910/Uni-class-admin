import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRST_SEMESTER_ID } from '../../test/semesterFixtures'
import { ThemeProvider } from '../../context/ThemeContext'
import { getSession, setSession } from '../../services/session'
import { AdminLayout } from './AdminLayout'

function renderLayout(entry = '/') {
  render(
    <QueryClientProvider client={new QueryClient()}><ThemeProvider>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route index element={<div>Nội dung Tổng quan</div>} />
            <Route path="users" element={<div>Nội dung Tài khoản</div>} />
            <Route path="classes" element={<div>Nội dung Lớp học</div>} />
            <Route path="attendance" element={<div>Nội dung Điểm danh QR</div>} />
            <Route path="academics" element={<div>Nội dung Học liệu và Bài tập</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider></QueryClientProvider>,
  )
}

describe('AdminLayout & Sidebar & TopHeaderBar', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    setSession({
      token: 'admin-token',
      user: { id: 'a1', fullName: 'Nguyễn Quản Trị', email: 'admin@uniclass.app', role: 'ROLE_ADMIN' },
    })
  })

  it('chuyển mục học vụ không mang theo ID chi tiết của mục trước', () => {
    renderLayout('/academics?tab=materials&semester=HK1&materialId=old')
    expect(screen.getByRole('link', { name: 'Bài tập' })).toHaveAttribute('href', '/academics?semester=HK1')
  })

  it('giữ UUID học kỳ khi chuyển tab và bỏ ID chi tiết', async () => {
    const actor = userEvent.setup()
    renderLayout(`/attendance?semesterId=${FIRST_SEMESTER_ID}&classId=cls-1&sessionId=old`)
    expect(screen.getByRole('link', { name: 'Cảnh báo' })).toHaveAttribute(
      'href', `/attendance?semesterId=${FIRST_SEMESTER_ID}&classId=cls-1&tab=alerts`,
    )
    await actor.click(screen.getByRole('button', { name: 'Học liệu & Bài tập' }))
    expect(screen.getByRole('link', { name: 'Bài tập' })).toHaveAttribute(
      'href', `/academics?semesterId=${FIRST_SEMESTER_ID}`,
    )
  })

  it.each(['semester=K%E1%BB%B3+c%C5%A9', 'semesterId='])('giữ bộ lọc chờ phân giải khi đổi nhóm báo cáo (%s)', async scope => {
    const actor = userEvent.setup()
    renderLayout(`/?${scope}`)
    await actor.click(screen.getByRole('button', { name: 'Điểm danh QR' }))
    expect(screen.getByRole('link', { name: 'Phiên điểm danh' })).toHaveAttribute('href', `/attendance?${scope}`)
  })

  afterEach(() => {
    setSession(null)
  })

  it('hiển thị thương hiệu UniClass, đủ 5 mục menu Đợt 1-3, nút thu gọn và switch theme', async () => {
    const actor = userEvent.setup()
    renderLayout()

    expect(screen.getByText('UniClass')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan hệ thống' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tài khoản' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Lớp học' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Điểm danh QR' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Học liệu & Bài tập' })).toHaveAttribute('aria-expanded', 'false')

    const collapseBtn = screen.getByRole('button', { name: 'Thu gọn thanh bên' })
    await actor.click(collapseBtn)
    expect(localStorage.getItem('uniclass_admin_sidebar')).toBe('collapsed')
    const expandBtn = screen.getByRole('button', { name: 'Mở rộng thanh bên' })
    expect(expandBtn).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Thanh điều hướng chính' })).toHaveClass('is-collapsed')
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-label', 'Tổng quan')

    await actor.click(expandBtn)
    expect(localStorage.getItem('uniclass_admin_sidebar')).toBe('expanded')
    expect(screen.getByRole('button', { name: 'Thu gọn thanh bên' })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Thanh điều hướng chính' })).not.toHaveClass('is-collapsed')

    const themeSwitch = screen.getByRole('switch', { name: /Giao diện/i })
    expect(themeSwitch).toHaveAttribute('aria-checked', 'false')
    await actor.click(themeSwitch)
    expect(themeSwitch).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('mở đúng nhóm từ URL, giữ bộ lọc khi chuyển mục con và chỉ mở một nhóm', async () => {
    const actor = userEvent.setup()
    renderLayout('/academics?tab=materials&classId=cls-1&semester=HK1')
    const academicGroup = screen.getByRole('button', { name: 'Học liệu & Bài tập' })
    const attendanceGroup = screen.getByRole('button', { name: 'Điểm danh QR' })
    expect(academicGroup).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: 'Học liệu & Thông báo' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: 'Học liệu & Thông báo' })).toBeInTheDocument()
    const assignments = screen.getByRole('link', { name: 'Bài tập' })
    expect(assignments).toHaveAttribute('href', '/academics?classId=cls-1&semester=HK1')
    await actor.click(assignments)
    expect(assignments).toHaveAttribute('aria-current', 'page')

    await actor.click(attendanceGroup)
    expect(academicGroup).toHaveAttribute('aria-expanded', 'false')
    expect(attendanceGroup).toHaveAttribute('aria-expanded', 'true')
    const alerts = screen.getByRole('link', { name: 'Cảnh báo' })
    expect(alerts).toHaveAttribute('href', '/attendance?semester=HK1&tab=alerts')
    await actor.click(alerts)
    expect(alerts).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: 'Cảnh báo điểm danh' })).toBeInTheDocument()
  })

  it('mở được menu con bằng nút biểu tượng khi sidebar thu gọn', async () => {
    const actor = userEvent.setup()
    localStorage.setItem('uniclass_admin_sidebar', 'collapsed')
    renderLayout()
    await actor.click(screen.getByRole('button', { name: 'Điểm danh QR' }))
    expect(screen.getByRole('link', { name: 'Phiên điểm danh' })).toHaveAttribute('href', '/attendance')
    expect(localStorage.getItem('uniclass_admin_sidebar')).toBe('expanded')
  })

  it('dịch cùng một vạch chỉ báo tới mục đang chọn, kể cả khi nhóm phía trên mở ra', async () => {
    const actor = userEvent.setup()
    renderLayout('/users')
    const navigation = screen.getByRole('navigation', { name: 'Điều hướng quản trị' })
    const users = within(navigation).getByRole('link', { name: 'Tài khoản' })
    const attendance = within(navigation).getByRole('button', { name: 'Điểm danh QR' })
    const academics = within(navigation).getByRole('button', { name: 'Học liệu & Bài tập' })

    vi.spyOn(users, 'offsetTop', 'get').mockReturnValue(46)
    vi.spyOn(users, 'offsetHeight', 'get').mockReturnValue(42)
    vi.spyOn(academics, 'offsetTop', 'get').mockImplementation(() => (
      attendance.getAttribute('aria-expanded') === 'true' ? 268 : 184
    ))
    vi.spyOn(academics, 'offsetHeight', 'get').mockReturnValue(42)

    await actor.click(academics)
    await actor.click(within(navigation).getByRole('link', { name: 'Bài tập' }))
    expect(navigation).toHaveAttribute('data-active-indicator')
    expect(navigation.style.getPropertyValue('--active-nav-center')).toBe('205px')

    await actor.click(attendance)
    expect(navigation.style.getPropertyValue('--active-nav-center')).toBe('289px')

    await actor.click(users)
    expect(screen.getByRole('navigation', { name: 'Điều hướng quản trị' })).toBe(navigation)
    expect(navigation.style.getPropertyValue('--active-nav-center')).toBe('67px')
  })

  it('giữ phiên khi hủy và chỉ đăng xuất sau khi xác nhận', async () => {
    const actor = userEvent.setup()
    renderLayout()
    const logout = screen.getByRole('button', { name: 'Đăng xuất' })
    await actor.click(logout)
    const dialog = screen.getByRole('dialog', { name: 'Đăng xuất' })
    expect(getSession()).not.toBeNull()
    await actor.click(within(dialog).getByRole('button', { name: 'Hủy' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(getSession()).not.toBeNull()

    await actor.click(logout)
    await actor.click(within(screen.getByRole('dialog', { name: 'Đăng xuất' })).getByRole('button', { name: 'Đăng xuất' }))
    expect(getSession()).toBeNull()
  })
})
