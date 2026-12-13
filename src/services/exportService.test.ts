import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { FIRST_SEMESTER_ID } from '../test/semesterFixtures'
import { api } from './api'
import { downloadAdminCsv } from './exportService'
import { setSession } from './session'

describe('exportService.downloadAdminCsv', () => {
  const originalCreateObjectURL = URL.createObjectURL
  const originalRevokeObjectURL = URL.revokeObjectURL
  let createdAnchor: HTMLAnchorElement | null = null

  beforeEach(() => {
    vi.restoreAllMocks()
    setSession({
      token: 'admin-token',
      user: { id: 'a1', fullName: 'Quản trị', email: 'admin@uit.vn', role: 'ROLE_ADMIN' },
    })
    URL.createObjectURL = vi.fn(() => 'blob:mock-csv-url')
    URL.revokeObjectURL = vi.fn()

    const origCreateElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName)
      if (tagName.toLowerCase() === 'a') {
        createdAnchor = el as HTMLAnchorElement
        vi.spyOn(createdAnchor, 'click').mockImplementation(() => {})
      }
      return el
    })
  })

  afterEach(() => {
    setSession(null)
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
    createdAnchor = null
  })

  it('tải tệp CSV với tên từ Content-Disposition, thu hồi object URL và truyền đúng params', async () => {
    const blob = new Blob(['\uFEFFHọ tên\r\nAn\r\n'], { type: 'text/csv;charset=UTF-8' })
    const getSpy = vi.spyOn(api, 'get').mockResolvedValue({
      data: blob,
      headers: { 'content-disposition': 'attachment; filename="uniclass-users-20261130-2100.csv"' },
    } as unknown as AxiosResponse<Blob>)

    const fileName = await downloadAdminCsv({
      url: '/admin/exports/users',
      params: { q: 'an', role: '', status: undefined },
      fallbackFileName: 'users.csv',
    })

    expect(getSpy).toHaveBeenCalledWith('/admin/exports/users', expect.objectContaining({
      params: { q: 'an' },
      responseType: 'blob',
      timeout: 30_000,
    }))
    expect(fileName).toBe('uniclass-users-20261130-2100.csv')
    expect(createdAnchor?.download).toBe('uniclass-users-20261130-2100.csv')
    expect(createdAnchor?.click).toHaveBeenCalledTimes(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-csv-url')
  })

  it('giữ UUID kỳ và bỏ tên kỳ cũ khi cả hai cùng có mặt', async () => {
    const getSpy = vi.spyOn(api, 'get').mockResolvedValue({
      data: new Blob(),
      headers: {},
    } as AxiosResponse<Blob>)

    await downloadAdminCsv({
      url: '/admin/exports/classes',
      params: { q: 'NT118', semesterId: FIRST_SEMESTER_ID, semester: 'Tên kỳ cũ' },
      fallbackFileName: 'classes.csv',
    })

    expect(getSpy).toHaveBeenCalledWith('/admin/exports/classes', expect.objectContaining({
      params: { q: 'NT118', semesterId: FIRST_SEMESTER_ID },
    }))
  })

  it('hủy tải xuống nếu quản trị viên đăng xuất trước khi yêu cầu hoàn tất', async () => {
    const blob = new Blob(['\uFEFFa,b\r\n'], { type: 'text/csv;charset=UTF-8' })
    vi.spyOn(api, 'get').mockImplementation(async () => {
      setSession(null)
      return {
        data: blob,
        headers: { 'content-disposition': 'attachment; filename="late.csv"' },
      } as unknown as AxiosResponse<Blob>
    })

    const fileName = await downloadAdminCsv({
      url: '/admin/exports/users',
      fallbackFileName: 'users.csv',
    })

    expect(fileName).toBeNull()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    expect(createdAnchor).toBeNull()
  })

  it('trích xuất thông báo lỗi tiếng Việt từ JSON Blob khi vượt ngưỡng 10.000 dòng', async () => {
    const errorBlob = new Blob(
      [JSON.stringify({ success: false, code: 40001, message: 'Số lượng bản ghi vượt quá giới hạn 10.000 dòng khi xuất CSV.' })],
      { type: 'application/json' },
    )
    const error = new AxiosError('Request failed with status code 400', undefined, undefined, undefined, {
      data: errorBlob,
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: {} as never,
    })
    vi.spyOn(api, 'get').mockRejectedValue(error)

    await expect(downloadAdminCsv({
      url: '/admin/exports/classes',
      fallbackFileName: 'classes.csv',
    })).rejects.toThrow('Số lượng bản ghi vượt quá giới hạn 10.000 dòng khi xuất CSV.')
  })
})
