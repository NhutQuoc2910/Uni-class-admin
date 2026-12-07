import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { searchAdmin, type AdminSearchItem } from '../../services/searchService'
import { AdminQuickSearch } from './AdminQuickSearch'

vi.mock('../../services/searchService', { spy: true })
const item: AdminSearchItem = { id: 'nt1', type: 'CLASS', title: 'Điện tử', subtitle: 'NT118 · HK1' }

function Location() {
  return <output>{useLocation().pathname}</output>
}

function show() {
  vi.useFakeTimers()
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><AdminQuickSearch /><Location /></MemoryRouter>
  </QueryClientProvider>)
  return screen.getByRole('combobox', { name: 'Tìm trong UniClass' })
}
const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
afterEach(() => { vi.useRealTimers(); vi.resetAllMocks() })

it('debounces, ranks as returned, and opens the keyboard selection', async () => {
  vi.mocked(searchAdmin).mockResolvedValue({ items: [item] })
  const input = show()
  fireEvent.change(input, { target: { value: 'd' } })
  await tick(300)
  expect(searchAdmin).not.toHaveBeenCalled()
  fireEvent.change(input, { target: { value: 'di' } })
  await tick(249)
  expect(searchAdmin).not.toHaveBeenCalled()
  await tick(1)
  expect(searchAdmin).toHaveBeenCalledTimes(1)
  await tick(5)
  expect(screen.getByRole('option')).toHaveTextContent('Điện tử')
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.getByText('/classes/nt1')).toBeInTheDocument()
})

it('keeps resolved matches when adding surrounding whitespace', async () => {
  vi.mocked(searchAdmin).mockResolvedValue({ items: [item] })
  const input = show()
  fireEvent.change(input, { target: { value: 'NT118' } })
  await tick(250)
  await tick(5)
  expect(screen.getByRole('option')).toBeInTheDocument()
  fireEvent.change(input, { target: { value: 'NT118 ' } })
  await tick(300)
  expect(screen.getByRole('option')).toBeInTheDocument()
  expect(searchAdmin).toHaveBeenCalledTimes(1)
})

it('hides late results, reports empty responses and dismisses on Escape', async () => {
  let resolve!: (value: { items: AdminSearchItem[] }) => void
  vi.mocked(searchAdmin).mockReturnValueOnce(new Promise(done => { resolve = done })).mockResolvedValue({ items: [] })
  const input = show()
  fireEvent.change(input, { target: { value: 'old' } })
  await tick(250)
  fireEvent.change(input, { target: { value: 'new' } })
  await act(async () => resolve({ items: [item] }))
  expect(screen.queryByRole('option')).toBeNull()
  await tick(250)
  await tick(10)
  expect(screen.getByText(/không tìm thấy/i)).toBeInTheDocument()
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(input).toHaveAttribute('aria-expanded', 'false')
})

it('Escape keeps the mobile field open and focused', async () => {
  vi.mocked(searchAdmin).mockResolvedValue({ items: [] })
  const input = show()
  fireEvent.click(screen.getByRole('button', { name: 'Mở tìm kiếm nhanh' }))
  fireEvent.change(input, { target: { value: 'nt' } })
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(screen.getByRole('button', { name: 'Mở tìm kiếm nhanh' })).toHaveAttribute('aria-expanded', 'true')
  expect(input).toHaveFocus()
  expect(input).toHaveAttribute('aria-expanded', 'false')
})

it('can retry a failed request, select by mouse, and clear a pending search', async () => {
  vi.mocked(searchAdmin).mockRejectedValueOnce(new Error('mất mạng')).mockResolvedValue({ items: [item] })
  const input = show()
  fireEvent.change(input, { target: { value: 'nt' } })
  await tick(250)
  await tick(10)
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  await tick(10)
  fireEvent.click(screen.getByRole('option'))
  expect(screen.getByText('/classes/nt1')).toBeInTheDocument()
  fireEvent.change(input, { target: { value: 'next' } })
  fireEvent.change(input, { target: { value: '' } })
  await tick(300)
  expect(searchAdmin).toHaveBeenCalledTimes(2)
})
