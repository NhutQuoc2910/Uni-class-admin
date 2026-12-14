import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { createAcademicUnit, listAcademicUnits, setUnitArchived, updateAcademicUnit } from '../services/academicUnitService'
import { AcademicUnitsPage } from './AcademicUnitsPage'

vi.mock('../services/academicUnitService', () => ({
  createAcademicUnit: vi.fn(), listAcademicUnits: vi.fn(), setUnitArchived: vi.fn(), updateAcademicUnit: vi.fn(),
}))

const item = { key: 'major1', code: '24', role: 'ROLE_STUDENT', name: 'Ngành mới', facultyName: 'Khoa mẫu',
  educationProgram: 'Đại học chính quy', lifecycleStatus: 'ACTIVE' } as const
const page = { page: 0, size: 20, totalElements: 1, items: [item] }

beforeEach(() => { vi.resetAllMocks(); vi.mocked(listAcademicUnits).mockResolvedValue(page) })

it('thêm, sửa và ngừng/khôi phục danh mục mà vẫn giữ nguyên mã', async () => {
  const actor = userEvent.setup()
  const query = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(createAcademicUnit).mockResolvedValue(item)
  vi.mocked(updateAcademicUnit).mockResolvedValue({ ...item, name: 'Ngành sửa' })
  vi.mocked(setUnitArchived).mockImplementation(async (_key, archive) => {
    const updated = { ...item, lifecycleStatus: archive ? 'ARCHIVED' : 'ACTIVE' } as const
    vi.mocked(listAcademicUnits).mockResolvedValue({ ...page, items: [updated] })
    return updated
  })
  render(<QueryClientProvider client={query}><AcademicUnitsPage /></QueryClientProvider>)
  await actor.click(screen.getByRole('button', { name: 'Thêm danh mục' }))
  let dialog = screen.getByRole('dialog')
  await actor.type(within(dialog).getByLabelText('Tên ngành'), 'Ngành mới')
  await actor.type(within(dialog).getByLabelText('Khoa phụ trách'), 'Khoa mẫu')
  await actor.selectOptions(within(dialog).getByLabelText('Hệ đào tạo'), 'Đại học chính quy')
  await actor.click(within(dialog).getByRole('button', { name: 'Lưu danh mục' }))
  expect(createAcademicUnit).toHaveBeenCalledExactlyOnceWith({
    name: 'Ngành mới', role: 'ROLE_STUDENT', facultyName: 'Khoa mẫu', educationProgram: 'Đại học chính quy',
  })
  await actor.click(await screen.findByRole('button', { name: 'Sửa' }))
  dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByRole('textbox', { name: 'Mã' })).not.toBeInTheDocument()
  await actor.clear(within(dialog).getByLabelText('Tên ngành'))
  await actor.type(within(dialog).getByLabelText('Tên ngành'), 'Ngành sửa')
  await actor.click(within(dialog).getByRole('button', { name: 'Lưu danh mục' }))
  expect(updateAcademicUnit).toHaveBeenCalledExactlyOnceWith('major1', { name: 'Ngành sửa' })
  await actor.click(await screen.findByRole('button', { name: 'Ngừng sử dụng' }))
  await actor.click(screen.getByRole('button', { name: 'Xác nhận ngừng sử dụng' }))
  await actor.click(await screen.findByRole('button', { name: 'Khôi phục' }))
  await actor.click(screen.getByRole('button', { name: 'Xác nhận khôi phục' }))
  expect(vi.mocked(setUnitArchived).mock.calls).toEqual([['major1', true], ['major1', false]])
  expect(screen.getByText('24')).toBeInTheDocument()
})
