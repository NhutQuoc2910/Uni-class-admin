import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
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
})
