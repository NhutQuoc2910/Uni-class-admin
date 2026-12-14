import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders, type AxiosAdapter } from 'axios'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  deleteAssignment,
  deleteMaterial,
  getAcademicsSummary,
  getAssignmentDetail,
  getMaterialDetail,
  listAssignments,
  listMaterials,
  type AdminAcademicsSummary,
  type AdminAssignmentDetail,
  type AdminAssignmentItem,
  type AdminMaterialItem,
} from '../services/academicsService'
import { downloadAdminCsv } from '../services/exportService'
import { App } from '../App'
import { api } from '../services/api'
import { setSession } from '../services/session'
import { AcademicsPage } from './AcademicsPage'
import { listSemesters } from '../services/semesterService'
import { FIRST_SEMESTER_ID, semesterFixture } from '../test/semesterFixtures'

vi.mock('../services/semesterService', () => ({ listSemesters: vi.fn() }))

vi.mock('../services/academicsService', () => ({
  deleteAssignment: vi.fn(),
  deleteMaterial: vi.fn(),
  getAcademicsSummary: vi.fn(),
  listAssignments: vi.fn(),
  getAssignmentDetail: vi.fn(),
  listMaterials: vi.fn(),
  getMaterialDetail: vi.fn(),
}))

vi.mock('../services/exportService', () => ({
  downloadAdminCsv: vi.fn(),
}))

const originalAdapter = api.defaults.adapter
const downloadAdapter = vi.fn<AxiosAdapter>()
const downloadBlob = new Blob(['sample'], { type: 'application/pdf' })
const createObjectURL = vi.fn(() => 'blob:http://localhost/sample')
const revokeObjectURL = vi.fn()

const sampleSummary: AdminAcademicsSummary = {
  assignmentCount: 5,
  openAssignmentCount: 3,
  overdueAssignmentCount: 2,
  expectedSubmissionCount: 20,
  enrolledSubmittedCount: 15,
  onTimeSubmittedCount: 12,
  lateSubmittedCount: 3,
  submissionRate: 75.0,
  actualSubmissionCount: 16,
  gradedFileSubmissionCount: 10,
  ungradedSubmissionCount: 6,
  directGradedCount: 2,
  gradingRate: 62.5,
  materialCount: 8,
  fileMaterialCount: 5,
  announcementCount: 3,
  urgentAnnouncementCount: 1,
}

const sampleAssignment: AdminAssignmentItem = {
  id: 'asg-1',
  classId: 'cls-1',
  classCode: 'NT118',
  className: 'Phát triển ứng dụng trên thiết bị di động',
  semester: '2026-2027 HK1',
  lecturerName: 'TS. Trần Minh',
  title: 'Bài tập lớn Android',
  deadline: '2026-12-10T16:59:00Z',
  createdAt: '2026-11-20T08:00:00Z',
  status: 'OPEN',
  hasAttachment: true,
  expectedCount: 10,
  enrolledSubmittedCount: 8,
  onTimeSubmittedCount: 7,
  lateSubmittedCount: 1,
  submissionRate: 80.0,
  actualSubmissionCount: 9,
  gradedFileSubmissionCount: 5,
  ungradedSubmissionCount: 4,
  directGradedCount: 1,
  gradingRate: 55.6,
  averageScore: 8.4,
}

const sampleDetail: AdminAssignmentDetail = {
  ...sampleAssignment,
  description: 'Nộp file APK và báo cáo PDF.',
  attachmentUrl: 'https://drive.google.com/file/d/spec1',
  attachmentExternalLink: true,
  submissions: [
    {
      submissionId: 'sub-1',
      studentId: 'sv-1',
      fullName: 'Nguyễn Gia An',
      email: 'an@uit.vn',
      studentCode: '00123456',
      enrolled: true,
      submissionState: 'ON_TIME',
      submittedAt: '2026-11-28T10:00:00Z',
      fileUrl: '/api/v1/storage/files/submissions/an.pdf',
      fileExternalLink: false,
      score: 9.0,
      feedback: 'Hoàn thiện tốt',
    },
    {
      submissionId: 'sub-2',
      studentId: 'sv-dropped',
      fullName: 'Lê Bảo Châu',
      email: 'chau@uit.vn',
      studentCode: '24520999',
      enrolled: false,
      submissionState: 'LATE',
      submittedAt: '2026-12-11T10:00:00Z',
      fileUrl: 'https://github.com/chau/repo',
      fileExternalLink: true,
      score: null,
      feedback: null,
    },
  ],
}

const sampleMaterials: AdminMaterialItem[] = [
  {
    id: 'mat-1',
    classId: 'cls-1',
    classCode: 'NT118',
    className: 'Phát triển ứng dụng',
    semester: '2026-2027 HK1',
    lecturerName: 'TS. Trần Minh',
    title: 'Slide Chương 1',
    category: 'FILE',
    fileType: 'PDF',
    createdAt: '2026-11-25T08:00:00Z',
    downloadUrl: '/api/v1/storage/files/materials/ch1.pdf',
    externalLink: false,
    announcementContent: null,
  },
  {
    id: 'mat-2',
    classId: 'cls-1',
    classCode: 'NT118',
    className: 'Phát triển ứng dụng',
    semester: '2026-2027 HK1',
    lecturerName: 'TS. Trần Minh',
    title: 'Tài liệu tham khảo ngoài',
    category: 'FILE',
    fileType: 'LINK',
    createdAt: '2026-11-24T08:00:00Z',
    downloadUrl: 'https://developer.android.com/guide',
    externalLink: true,
    announcementContent: null,
  },
  {
    id: 'mat-3',
    classId: 'cls-1',
    classCode: 'NT118',
    className: 'Phát triển ứng dụng',
    semester: '2026-2027 HK1',
    lecturerName: 'TS. Trần Minh',
    title: 'Tệp liên kết hỏng',
    category: 'FILE',
    fileType: 'PDF',
    createdAt: '2026-11-23T08:00:00Z',
    downloadUrl: null,
    externalLink: false,
    announcementContent: null,
  },
  {
    id: 'mat-4',
    classId: 'cls-1',
    classCode: 'NT118',
    className: 'Phát triển ứng dụng',
    semester: '2026-2027 HK1',
    lecturerName: 'TS. Trần Minh',
    title: 'Thông báo đổi phòng',
    category: 'URGENT_ANNOUNCEMENT',
    fileType: 'URGENT_ANNOUNCEMENT',
    createdAt: '2026-11-22T08:00:00Z',
    downloadUrl: null,
    externalLink: false,
    announcementContent: 'Chuyển sang phòng B3.10 lúc 07:30.',
  },
]

it('mở học liệu ngoài trang hiện tại theo ID mà chưa tải tệp', async () => {
  vi.mocked(listMaterials).mockResolvedValueOnce({ items: [], page: 0, size: 20, totalElements: 0, availableSemesters: [] })
  renderAcademics('/academics?tab=materials&materialId=' + sampleMaterials[0].id)
  const drawer = await screen.findByRole('dialog')
  expect(await within(drawer).findByText(sampleMaterials[0].title)).toBeInTheDocument()
  expect(downloadAdapter).not.toHaveBeenCalled()
})

it.each([
  ['assignments&assignmentId=asg-1', 'Nộp file APK và báo cáo PDF.', getAssignmentDetail, 'asg-1'],
  ['materials&materialId=mat-1', 'Slide Chương 1', getMaterialDetail, 'mat-1'],
])('mở chi tiết học vụ theo ID dù danh mục học kỳ lỗi (%s)', async (tabAndDetail, content, getDetail, id) => {
  vi.mocked(listSemesters).mockRejectedValue(new Error('Lỗi danh mục học kỳ'))

  renderAcademics('/academics?semester=HK1&tab=' + tabAndDetail)

  const drawer = within(await screen.findByRole('dialog'))
  expect(await drawer.findByText(content)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled()
  expect(getDetail).toHaveBeenCalledWith(id, expect.any(AbortSignal))
  expect(getAcademicsSummary).not.toHaveBeenCalled()
  expect(listAssignments).not.toHaveBeenCalled()
  expect(listMaterials).not.toHaveBeenCalled()
})

function LocationDisplay() {
  const loc = useLocation()
  return <div data-testid="location-search">{loc.search}</div>
}

function renderAcademics(initialEntry = '/academics', withApp = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        {withApp ? <App /> : <Routes>
          <Route
            path="/academics"
            element={
              <>
                <AcademicsPage />
                <LocationDisplay />
              </>
            }
          />
          <Route path="/classes/:id" element={<div>Trang lớp</div>} />
        </Routes>}
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

it('xóa bài tập sau khi xác nhận mất bài nộp và điểm', async () => {
  const actor = userEvent.setup()
  vi.mocked(deleteAssignment).mockResolvedValue(undefined)
  renderAcademics('/academics?assignmentId=' + sampleAssignment.id)
  await actor.click(await screen.findByRole('button', { name: 'Xóa bài tập' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Xóa bài tập' }))
  expect(dialog.getByText(/điểm đã công bố/)).toBeInTheDocument()
  await actor.click(dialog.getByRole('button', { name: 'Xóa vĩnh viễn' }))
  expect(await screen.findByText('Đã xóa bài tập.')).toBeInTheDocument()
  expect(deleteAssignment).toHaveBeenCalledExactlyOnceWith(sampleAssignment.id)
})

it('kiểm tra thông báo đã mất trước khi báo xóa thành công sau lỗi mạng', async () => {
  const actor = userEvent.setup()
  const item = sampleMaterials[3]
  vi.mocked(deleteMaterial).mockRejectedValue(new AxiosError('network'))
  renderAcademics('/academics?tab=materials&materialId=' + item.id)
  await actor.click(await screen.findByRole('button', { name: 'Xóa thông báo' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Xóa thông báo' }))
  await actor.click(dialog.getByRole('button', { name: 'Xóa vĩnh viễn' }))
  const retry = await dialog.findByRole('button', { name: 'Tải lại trạng thái' })
  expect(screen.queryByText('Đã xóa thông báo.')).not.toBeInTheDocument()
  const missing = new AxiosError()
  missing.response = { status: 404 } as typeof missing.response
  vi.mocked(getMaterialDetail).mockRejectedValueOnce(missing)
  await actor.click(retry)
  expect(await screen.findByText('Đã xóa thông báo.')).toBeInTheDocument()
  expect(deleteMaterial).toHaveBeenCalledExactlyOnceWith(item.id)
})

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listSemesters).mockResolvedValue([semesterFixture(FIRST_SEMESTER_ID, '2026-2027 HK1')])
  api.defaults.adapter = downloadAdapter
  downloadAdapter.mockImplementation(async config => ({
    config,
    data: downloadBlob,
    status: 200,
    statusText: 'OK',
    headers: new AxiosHeaders(),
  }))
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = createObjectURL
    static revokeObjectURL = revokeObjectURL
  })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  setSession({
    token: 'admin-token',
    user: { id: 'a1', fullName: 'Quản trị', email: 'admin@uit.vn', role: 'ROLE_ADMIN' },
  })
  vi.mocked(getAcademicsSummary).mockResolvedValue(sampleSummary)
  vi.mocked(listAssignments).mockResolvedValue({
    items: [sampleAssignment],
    page: 0,
    size: 20,
    totalElements: 1,
    availableSemesters: ['2026-2027 HK1'],
  })
  vi.mocked(getAssignmentDetail).mockResolvedValue(sampleDetail)
  vi.mocked(getMaterialDetail).mockImplementation(async id => sampleMaterials.find(item => item.id === id)!)
  vi.mocked(listMaterials).mockResolvedValue({
    items: sampleMaterials,
    page: 0,
    size: 20,
    totalElements: 4,
    availableSemesters: ['2026-2027 HK1'],
  })
  vi.mocked(downloadAdminCsv).mockResolvedValue('uniclass-assignments-20261130-2100.csv')
})

afterEach(() => {
  api.defaults.adapter = originalAdapter
  setSession(null)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('hiển thị bộ lọc và bảng trước khi tải xong thống kê, lọc chờ chấm và xuất CSV', async () => {
  const actor = userEvent.setup()
  let resolveSummary!: (v: AdminAcademicsSummary) => void
  vi.mocked(getAcademicsSummary).mockReturnValueOnce(new Promise(res => { resolveSummary = res }))

  renderAcademics('/academics')
  expect(screen.getByRole('combobox', { name: 'Học kỳ' })).toBeInTheDocument()
  expect(await screen.findByText('Bài tập lớn Android')).toBeInTheDocument()
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument()

  resolveSummary(sampleSummary)
  expect(await screen.findByText(/75% lượt nộp/)).toBeInTheDocument()
  expect(screen.getByText(/6 lượt nộp chờ chấm/)).toBeInTheDocument()

  await actor.click(screen.getByRole('combobox', { name: 'Chấm điểm' }))
  await actor.click(screen.getByRole('option', { name: 'Có bài chờ chấm' }))
  await waitFor(() => {
    expect(vi.mocked(listAssignments).mock.calls.some(([params]) => params.hasUngraded === true)).toBe(true)
  })

  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/assignments',
    params: expect.objectContaining({ hasUngraded: true }),
  }))

  await actor.click(screen.getByRole('button', { name: 'Xem chi tiết' }))
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByText('Nộp file APK và báo cáo PDF.')).toBeInTheDocument()
  expect(within(dialog).getAllByText(/Liên kết ngoài/i)).toHaveLength(2)
  expect(within(dialog).getByText('Đã rời lớp')).toBeInTheDocument()
  expect(within(dialog).getByText('00123456')).toBeInTheDocument()

  await actor.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('đọc tab và classId trực tiếp từ URL, lọc đồng bộ KPI + bảng và phân biệt Mở tệp / Liên kết ngoài / Xem nội dung', async () => {
  const actor = userEvent.setup()
  renderAcademics('/academics?tab=materials&classId=cls-1')

  expect(await screen.findByText('Slide Chương 1')).toBeInTheDocument()
  expect(getAcademicsSummary).toHaveBeenCalledWith(
    expect.objectContaining({ classId: 'cls-1' }),
    expect.any(AbortSignal),
  )
  expect(listMaterials).toHaveBeenCalledWith(
    expect.objectContaining({ classId: 'cls-1' }),
    expect.any(AbortSignal),
  )

  const slideRow = screen.getByText('Slide Chương 1').closest('tr')!
  await actor.click(within(slideRow).getByRole('button', { name: 'Tải tệp' }))
  expectDownload('/api/v1/storage/files/materials/ch1.pdf')
  expect(createObjectURL).toHaveBeenCalledWith(downloadBlob)
  expect(vi.mocked(HTMLAnchorElement.prototype.click).mock.instances[0]).toHaveAttribute('download', 'ch1.pdf')
  expect(revokeObjectURL).not.toHaveBeenCalled()
  expect(within(slideRow).queryByText(/Liên kết ngoài/i)).not.toBeInTheDocument()

  const extRow = screen.getByText('Tài liệu tham khảo ngoài').closest('tr')!
  expect(within(extRow).getByText(/Liên kết ngoài/i)).toBeInTheDocument()
  expect(within(extRow).getByText(/developer\.android\.com/i)).toBeInTheDocument()
  expect(screen.getByText('Liên kết không hợp lệ')).toBeInTheDocument()

  await actor.click(screen.getByRole('button', { name: 'Xem nội dung' }))
  const contentDialog = await screen.findByRole('dialog')
  expect(within(contentDialog).getByText('Chuyển sang phòng B3.10 lúc 07:30.')).toBeInTheDocument()
  const closeContentBtn = within(contentDialog).getByRole('button', { name: 'Đóng nội dung thông báo' })
  expect(closeContentBtn).toHaveFocus()
  await actor.tab()
  expect(within(contentDialog).getByRole('button', { name: 'Xóa thông báo' })).toHaveFocus()
  await actor.tab()
  expect(closeContentBtn).toHaveFocus()
  await actor.keyboard('{Escape}')

  await actor.click(screen.getByRole('button', { name: /Bỏ lọc lớp/i }))
  expect(screen.getByTestId('location-search')).not.toHaveTextContent('classId=')

  const list = screen.getByRole('region', { name: 'Danh sách học liệu và thông báo' })
  expect(within(list).getByRole('combobox', { name: 'Học kỳ' })).toBeInTheDocument()
  expect(within(list).getByRole('combobox', { name: 'Loại nội dung' })).toBeInTheDocument()

  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  await actor.click(screen.getByRole('option', { name: '2026-2027 HK1' }))
  await waitFor(() => {
    expect(getAcademicsSummary).toHaveBeenCalledWith(
      expect.objectContaining({ semesterId: FIRST_SEMESTER_ID }),
      expect.any(AbortSignal),
    )
  })
})

function expectDownload(path: string) {
  expect(downloadAdapter).toHaveBeenCalledWith(expect.objectContaining({ responseType: 'blob' }))
  const config = downloadAdapter.mock.lastCall![0]
  expect(api.getUri(config)).toBe(path)
  expect(config.headers.get('Authorization')).toBe('Bearer admin-token')
}

function rejectDownload(status: number) {
  downloadAdapter.mockImplementationOnce(async config => {
    throw new AxiosError('Download failed', undefined, config, undefined, {
      config,
      data: new Blob(),
      status,
      statusText: String(status),
      headers: new AxiosHeaders(),
    })
  })
}

it('tải tệp đề và bài nộp qua API xác thực', async () => {
  const actor = userEvent.setup()
  vi.mocked(getAssignmentDetail).mockResolvedValueOnce({
    ...sampleDetail,
    attachmentUrl: '/api/v1/storage/files/assignments/spec.pdf',
    attachmentExternalLink: false,
  })
  renderAcademics()

  await actor.click(await screen.findByRole('button', { name: 'Xem chi tiết' }))
  const drawer = within(await screen.findByRole('dialog'))
  await actor.click(await drawer.findByRole('button', { name: 'Tải tệp đính kèm' }))
  expectDownload('/api/v1/storage/files/assignments/spec.pdf')

  await actor.click(drawer.getByRole('button', { name: 'Tải bài nộp' }))
  expectDownload('/api/v1/storage/files/submissions/an.pdf')
  expect(createObjectURL).toHaveBeenCalledTimes(2)
})

it('mở liên kết ngoài dưới dạng liên kết trình duyệt mà không gọi API', async () => {
  const actor = userEvent.setup()
  renderAcademics()

  await actor.click(await screen.findByRole('button', { name: 'Xem chi tiết' }))
  const drawer = within(await screen.findByRole('dialog'))
  for (const [name, url] of [
    ['Mở tệp đính kèm', 'https://drive.google.com/file/d/spec1'],
    ['Mở bài nộp', 'https://github.com/chau/repo'],
  ]) {
    const link = await drawer.findByRole('link', { name })
    expect(link).toHaveAttribute('href', url)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    link.addEventListener('click', event => event.preventDefault(), { once: true })
    await actor.click(link)
  }
  expect(downloadAdapter).not.toHaveBeenCalled()
})

it.each([
  '//files.example.test/api/v1/storage/files/materials/ch1.pdf',
  '/api/v1/storage/files/materials/%2e%2e',
  '/api/v1/users/me',
])('không gửi JWT cho đường dẫn ngoài hợp đồng %s', async path => {
  vi.mocked(listMaterials).mockResolvedValueOnce({
    items: [{ ...sampleMaterials[0], downloadUrl: path }],
    page: 0,
    size: 20,
    totalElements: 1,
    availableSemesters: [],
  })
  renderAcademics('/academics?tab=materials')

  const row = within((await screen.findByText('Slide Chương 1')).closest('tr')!)
  expect(row.getByText('Liên kết không hợp lệ')).toBeInTheDocument()
  expect(row.queryByRole('button', { name: 'Tải tệp' })).not.toBeInTheDocument()
  expect(row.queryByRole('link', { name: 'Mở tệp' })).not.toBeInTheDocument()
  expect(downloadAdapter).not.toHaveBeenCalled()
})

it.each([
  [403, 'Bạn không có quyền tải tệp này.'],
  [404, 'Không tìm thấy tệp.'],
])('hiện lỗi tải tệp HTTP %d tại dòng học liệu', async (status, message) => {
  const actor = userEvent.setup()
  rejectDownload(status)
  renderAcademics('/academics?tab=materials')

  const row = within((await screen.findByText('Slide Chương 1')).closest('tr')!)
  await actor.click(row.getByRole('button', { name: 'Tải tệp' }))
  expect(await row.findByRole('alert')).toHaveTextContent(message)
  expect(createObjectURL).not.toHaveBeenCalled()
})

it('hiện thông báo đăng nhập lại khi API tải tệp trả 401', async () => {
  const actor = userEvent.setup()
  rejectDownload(401)
  renderAcademics('/academics?tab=materials', true)

  await actor.click(await screen.findByRole('button', { name: 'Tải tệp' }))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị viên' })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  expect(createObjectURL).not.toHaveBeenCalled()
})

it('giữ UUID học kỳ đã đổi tên cho thống kê, danh sách và CSV học liệu', async () => {
  const actor = userEvent.setup()
  vi.mocked(listSemesters).mockResolvedValue([semesterFixture(FIRST_SEMESTER_ID, 'Kỳ đã đổi tên')])
  renderAcademics(`/academics?tab=materials&classId=cls-1&semesterId=${FIRST_SEMESTER_ID}`)

  expect(await screen.findByText('Slide Chương 1')).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Học kỳ' })).toHaveTextContent('Kỳ đã đổi tên')
  const filters = { classId: 'cls-1', semesterId: FIRST_SEMESTER_ID }
  expect(getAcademicsSummary).toHaveBeenCalledWith(filters, expect.any(AbortSignal))
  expect(listMaterials).toHaveBeenCalledWith(expect.objectContaining(filters), expect.any(AbortSignal))

  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/materials',
    params: expect.objectContaining(filters),
  }))
})
