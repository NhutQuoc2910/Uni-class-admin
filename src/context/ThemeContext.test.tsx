import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryState } from '../components/common/QueryState'
import { ThemeProvider, useTheme } from './ThemeContext'

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme()
  return (
    <button type="button" onClick={toggleTheme}>
      Chế độ: {theme}
    </button>
  )
}

describe('ThemeContext & QueryState Skeleton', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  afterEach(() => {
    Reflect.deleteProperty(document, 'startViewTransition')
    vi.unstubAllGlobals()
  })

  it('mặc định dùng Nordic Light, chuyển sang Midnight Dark và chỉ lưu theme vào localStorage', async () => {
    const actor = userEvent.setup()
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )

    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(screen.getByRole('button', { name: 'Chế độ: light' })).toBeInTheDocument()

    await actor.click(screen.getByRole('button', { name: 'Chế độ: light' }))

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem('uniclass_admin_theme')).toBe('dark')
    expect(localStorage.length).toBe(1)
  })

  it('hiển thị skeleton với role status và aria-busy khi đang tải', () => {
    render(
      <QueryState
        loading
        error={null}
        retry={() => {}}
        skeleton={<div data-testid="custom-skeleton" />}
      >
        <div>Nội dung</div>
      </QueryState>,
    )

    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('custom-skeleton')).toBeInTheDocument()
  })

  it('bắt đầu hiệu ứng loang từ tâm nút và dọn cấu hình khi hiệu ứng kết thúc', async () => {
    let finish!: () => void
    const finished = new Promise<void>(resolve => { finish = resolve })
    const start = vi.fn((update: () => void) => {
      expect(document.documentElement.dataset.theme).toBe('light')
      update()
      expect(document.documentElement.dataset.theme).toBe('dark')
      return { ready: Promise.resolve(), finished }
    })
    Object.defineProperty(document, 'startViewTransition', { configurable: true, value: start })
    const actor = userEvent.setup()
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>)
    const button = screen.getByRole('button', { name: 'Chế độ: light' })
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 100, 40))

    await actor.click(button)

    expect(start).toHaveBeenCalledOnce()
    const root = document.documentElement
    expect(root.dataset.themeTransition).toBe('')
    expect(root.style.getPropertyValue('--theme-origin-x')).toBe('70px')
    expect(root.style.getPropertyValue('--theme-origin-y')).toBe('50px')
    expect(root.style.getPropertyValue('--theme-reveal-radius')).toBe(
      `${Math.hypot(window.innerWidth - 70, window.innerHeight - 50)}px`,
    )

    await act(async () => finish())
    expect(root).not.toHaveAttribute('data-theme-transition')
    expect(root.style.getPropertyValue('--theme-origin-x')).toBe('')
    expect(localStorage.getItem('uniclass_admin_theme')).toBe('dark')
  })

  it('đổi theme ngay với thiết lập giảm chuyển động', async () => {
    const start = vi.fn()
    Object.defineProperty(document, 'startViewTransition', { configurable: true, value: start })
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
    const actor = userEvent.setup()
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>)

    await actor.click(screen.getByRole('button', { name: 'Chế độ: light' }))

    expect(start).not.toHaveBeenCalled()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
