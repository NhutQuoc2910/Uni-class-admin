import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider } from '../../context/ThemeContext'
import { getSession, setSession } from '../../services/session'
import { AdminLayout } from './AdminLayout'

describe('AdminLayout & Sidebar & TopHeaderBar', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    setSession({
      token: 'admin-token',
      user: { id: 'a1', fullName: 'Nguyễn Quản Trị', email: 'admin@uniclass.app', role: 'ROLE_ADMIN' },
    })
  })

  afterEach(() => {
    setSession(null)
  })

  it('hiển thị thương hiệu UniClass, đủ 5 mục menu Đợt 1-3, nút thu gọn và switch theme', async () => {
    const actor = userEvent.setup()
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/']}>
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
      </ThemeProvider>,
    )

    expect(screen.getByText('UniClass')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan hệ thống' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tài khoản' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Lớp học' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Điểm danh QR' })).toHaveAttribute('href', '/attendance')
    expect(screen.getByRole('link', { name: 'Học liệu & Bài tập' })).toHaveAttribute('href', '/academics')

    const collapseBtn = screen.getByRole('button', { name: 'Thu gọn thanh bên' })
    await actor.click(collapseBtn)
    expect(localStorage.getItem('uniclass_admin_sidebar')).toBe('collapsed')
    expect(screen.getByRole('button', { name: 'Mở rộng thanh bên' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-label', 'Tổng quan')

    const themeSwitch = screen.getByRole('switch', { name: /Giao diện/i })
    expect(themeSwitch).toHaveAttribute('aria-checked', 'false')
    await actor.click(themeSwitch)
    expect(themeSwitch).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    await actor.click(screen.getByRole('button', { name: 'Đăng xuất' }))
    expect(getSession()).toBeNull()
  })
})
