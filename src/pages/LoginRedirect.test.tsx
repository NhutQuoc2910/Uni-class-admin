import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { ThemeProvider } from '../context/ThemeContext'
import {
  getAcademicsSummary,
  listAssignments,
  listMaterials,
} from '../services/academicsService'
import { loginAdmin } from '../services/authService'
import { getClassDetail, listClasses } from '../services/classService'
import { getAttendanceByClass, getOverview } from '../services/dashboardService'
import { setSession } from '../services/session'
import { listUsers } from '../services/userService'
import { LoginPage } from './LoginPage'
import { listSemesters } from '../services/semesterService'
import { FIRST_SEMESTER_ID, semesterFixture } from '../test/semesterFixtures'

vi.mock('../services/semesterService', () => ({ listSemesters: vi.fn() }))

vi.mock('../services/authService', () => ({
  loginAdmin: vi.fn(),
}))

vi.mock('../services/academicsService', () => ({
  getAcademicsSummary: vi.fn(),
  listAssignments: vi.fn(),
  getAssignmentDetail: vi.fn(),
  listMaterials: vi.fn(),
}))

vi.mock('../services/dashboardService', () => ({
  getOverview: vi.fn(),
  getAttendanceByClass: vi.fn(),
}))

vi.mock('../services/userService', () => ({
  listUsers: vi.fn(),
  getUserDetail: vi.fn(),
  setUserStatus: vi.fn(),
}))

vi.mock('../services/classService', () => ({
  listClasses: vi.fn(),
  getClassDetail: vi.fn(),
  archiveClass: vi.fn(),
  restoreClass: vi.fn(),
}))

function UrlProbe() {
  const loc = useLocation()
  return <div data-testid="current-url">{loc.pathname + loc.search}</div>
}

const adminSession = {
  token: 'admin-jwt',
  user: { id: 'admin-1', email: 'admin@uniclass.app', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
}

describe('LoginPage redirect preservation', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(listSemesters).mockResolvedValue([semesterFixture(FIRST_SEMESTER_ID, '2026-2027 HK1')])
    setSession(null)
    vi.mocked(loginAdmin).mockResolvedValue(adminSession)
    vi.mocked(getAcademicsSummary).mockResolvedValue({
      assignmentCount: 1,
      openAssignmentCount: 1,
      overdueAssignmentCount: 0,
      expectedSubmissionCount: 2,
      enrolledSubmittedCount: 1,
      onTimeSubmittedCount: 1,
      lateSubmittedCount: 0,
      submissionRate: 50,
      actualSubmissionCount: 1,
      gradedFileSubmissionCount: 0,
      ungradedSubmissionCount: 1,
      directGradedCount: 0,
      gradingRate: 0,
      materialCount: 1,
      fileMaterialCount: 1,
      announcementCount: 0,
      urgentAnnouncementCount: 0,
    })
    vi.mocked(listAssignments).mockResolvedValue({
      items: [], page: 0, size: 20, totalElements: 0, availableSemesters: ['2026-2027 HK1'],
    })
    vi.mocked(listMaterials).mockResolvedValue({
      items: [
        {
          id: 'mat-1',
          classId: '11111111-1111-1111-1111-111111111111',
          classCode: 'NT118',
          className: 'Mobile',
          semester: '2026-2027 HK1',
          lecturerName: 'GV A',
          title: 'Slide Đợt 3',
          category: 'FILE',
          fileType: 'PDF',
          createdAt: '2026-11-30T08:00:00Z',
          downloadUrl: '/api/v1/storage/files/materials/slide.pdf',
          externalLink: false,
          announcementContent: null,
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
      availableSemesters: ['2026-2027 HK1'],
    })
    vi.mocked(getOverview).mockResolvedValue({
      userCount: 0, classCount: 0, assignmentCount: 0, submissionCount: 0,
      studentCount: 0, lecturerCount: 0, activeUserCount: 0, lockedUserCount: 0,
      activeClassCount: 0, archivedClassCount: 0, materialCount: 0,
      weeklyNewUsers: [], weeklyActivities: [],
      overallAttendanceRate: null, overallPresentCount: 0, overallExpectedCount: 0, closedSessionCount: 0, openSessionCount: 0,
      attendanceTrend: [], scheduleHeatmap: [],
      expectedSubmissionCount: 0, enrolledSubmittedCount: 0, onTimeSubmittedCount: 0, lateSubmittedCount: 0, submissionRate: null,
      gradedFileSubmissionCount: 0, ungradedSubmissionCount: 0, directGradedCount: 0, gradingRate: null,
      recentSessions: [], lowAttendanceClassCount: 0, lowAttendanceClasses: [],
    })
    vi.mocked(getAttendanceByClass).mockResolvedValue({
      items: [], page: 0, size: 10, totalElements: 0, availableSemesters: [],
    })
    vi.mocked(listUsers).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0 })
    vi.mocked(listClasses).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0, availableSemesters: [] })
    vi.mocked(getClassDetail).mockResolvedValue({
      id: 'cls-1', code: 'NT118', name: 'Mobile', semester: 'HK1', lecturerName: 'GV',
      status: 'ACTIVE', memberCount: 0, room: null,
      semesterId: 'hk1', lecturerId: 'gv', maxStudents: 60, effectiveVisibility: 'PRIVATE',
      visibilityOverride: 'AUTO', enrollmentOpenAt: null, enrollmentCloseAt: null, inheritsSemesterWindow: true,
      attendance: { classId: 'cls-1', classCode: 'NT118', className: 'Mobile', closedSessionCount: 0, presentCount: 0, expectedCount: 0, attendanceRate: null },
    })
  })

  afterEach(() => {
    setSession(null)
  })

  it('giữ nguyên đường dẫn /academics cùng tab, classId và UUID học kỳ sau khi đăng nhập', async () => {
    const actor = userEvent.setup()
    const targetUrl = '/academics?tab=materials&classId=11111111-1111-1111-1111-111111111111&semester=2026-2027%20HK1'
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <ThemeProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[targetUrl]}>
            <App />
            <UrlProbe />
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    )

    expect(screen.getByTestId('current-url')).toHaveTextContent('/login')
    expect(screen.getByRole('heading', { name: 'Đăng nhập quản trị viên' })).toBeInTheDocument()
    expect(screen.queryByText(/Sử dụng tài khoản có vai trò Quản trị viên/)).not.toBeInTheDocument()

    await actor.type(screen.getByLabelText('Email'), 'admin@uniclass.app')
    await actor.type(screen.getByLabelText('Mật khẩu'), 'Admin@123')
    await actor.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(await screen.findByText('Slide Đợt 3')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('current-url')).toHaveTextContent(
      targetUrl.replace('semester=2026-2027%20HK1', `semesterId=${FIRST_SEMESTER_ID}`),
    ))
    await waitFor(() => {
      expect(getAcademicsSummary).toHaveBeenCalledWith(
        { classId: '11111111-1111-1111-1111-111111111111', semesterId: FIRST_SEMESTER_ID },
        expect.any(AbortSignal),
      )
      expect(listMaterials).toHaveBeenCalledWith(
        expect.objectContaining({
          classId: '11111111-1111-1111-1111-111111111111',
          semesterId: FIRST_SEMESTER_ID,
        }),
        expect.any(AbortSignal),
      )
    })
  })

  it('giữ nguyên chuyển hướng về các đường dẫn đã hỗ trợ như /users và /classes/:id', async () => {
    const actor = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <ThemeProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/classes/cls-1']}>
            <App />
            <UrlProbe />
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    )

    await actor.type(screen.getByLabelText('Email'), 'admin@uniclass.app')
    await actor.type(screen.getByLabelText('Mật khẩu'), 'Admin@123')
    await actor.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(await screen.findByText('NT118')).toBeInTheDocument()
    expect(screen.getByTestId('current-url')).toHaveTextContent('/classes/cls-1')
  })

  it('giữ UUID học kỳ của trang Tổng quan khi đăng nhập lại', async () => {
    const actor = userEvent.setup()
    const target = `/?semesterId=${FIRST_SEMESTER_ID}`
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <ThemeProvider><QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[target]}><App /><UrlProbe /></MemoryRouter>
      </QueryClientProvider></ThemeProvider>,
    )
    await actor.type(screen.getByLabelText('Email'), 'admin@uniclass.app')
    await actor.type(screen.getByLabelText('Mật khẩu'), 'Admin@123')
    await actor.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    await waitFor(() => expect(screen.getByTestId('current-url').textContent).toBe(target))
    await waitFor(() => expect(getOverview).toHaveBeenCalledWith(FIRST_SEMESTER_ID, expect.any(AbortSignal)))
  })

  it.each([
    'https://evil.com/academics',
    '//evil.com/academics',
    '/\\evil.com/academics',
    '/\u0007academics',
    '/login',
    '/unknown-page',
  ])('chặn open redirect và fallback về / với giá trị from=%s', payload => {
    setSession(adminSession)
    render(
      <ThemeProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: payload } }]}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="*" element={<UrlProbe />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    )

    expect(screen.getByTestId('current-url')).toHaveTextContent(/^\/$/)
  })
})
