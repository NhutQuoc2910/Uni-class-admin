import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  getAcademicsSummary,
  getAssignmentDetail,
  listAssignments,
  listMaterials,
  type AdminAcademicsSummary,
  type AdminAssignmentDetail,
  type AdminAssignmentItem,
  type AdminMaterialItem,
} from '../services/academicsService'
import { downloadAdminCsv } from '../services/exportService'
import { setSession } from '../services/session'
import { AcademicsPage } from './AcademicsPage'

vi.mock('../services/academicsService', () => ({
  getAcademicsSummary: vi.fn(),
  listAssignments: vi.fn(),
  getAssignmentDetail: vi.fn(),
  listMaterials: vi.fn(),
}))

vi.mock('../services/exportService', () => ({
  downloadAdminCsv: vi.fn(),
}))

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

function LocationDisplay() {
  const loc = useLocation()
  return <div data-testid="location-search">{loc.search}</div>
}

function renderAcademics(initialEntry = '/academics') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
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
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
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
  vi.mocked(listMaterials).mockResolvedValue({
    items: sampleMaterials,
    page: 0,
    size: 20,
    totalElements: 4,
    availableSemesters: ['2026-2027 HK1'],
  })
  vi.mocked(downloadAdminCsv).mockResolvedValue('uniclass-assignments-20261130-2100.csv')
})

afterEach(() => setSession(null))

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
  const internalLink = within(slideRow).getByRole('link', { name: /Mở tệp/i })
  expect(internalLink).toHaveAttribute('href', '/api/v1/storage/files/materials/ch1.pdf')
  expect(internalLink).toHaveAttribute('rel', 'noopener noreferrer')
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
      expect.objectContaining({ semester: '2026-2027 HK1' }),
      expect.any(AbortSignal),
    )
  })
})
