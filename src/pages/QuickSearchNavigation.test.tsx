import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { App } from '../App'
import { api } from '../services/api'
import { searchResultPath, type AdminSearchItem } from '../services/searchService'
import { setSession } from '../services/session'

const adapter = api.defaults.adapter
afterEach(() => { api.defaults.adapter = adapter; setSession(null) })

it.each([
  ['USER', '/admin/users/second'],
  ['CLASS', '/admin/classes/second'],
  ['ASSIGNMENT', '/admin/academics/assignments/second'],
  ['SESSION', '/admin/attendance/sessions/second'],
  ['MATERIAL', '/admin/academics/materials/second'],
  ['ANNOUNCEMENT', '/admin/academics/materials/second'],
] as const)('opens %s by ID outside the current list page', async (type, detailUrl) => {
  setSession({ token: 'test', user: { role: 'ROLE_ADMIN', id: 'a', email: 'a@test', fullName: 'Admin' } })
  api.defaults.adapter = async config => {
    if (config.url === detailUrl) throw new Error('Mục đã bị xóa')
    // List and KPI requests remain pending while the independent detail lookup finishes.
    return new Promise(() => {})
  }
  const item: AdminSearchItem = { type, id: 'second', title: 'Cùng tiêu đề', subtitle: 'HK2' }
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[searchResultPath(item)]}><App /></MemoryRouter>
  </QueryClientProvider>)
  expect(await screen.findByText('Mục đã bị xóa')).toBeInTheDocument()
})
