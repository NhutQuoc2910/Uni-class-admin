import { AxiosError, AxiosHeaders, type AxiosAdapter } from 'axios'
import { afterEach, describe, expect, it } from 'vitest'
import { api, request } from '../services/api'
import { loginAdmin } from '../services/authService'
import { getSession, setSession } from '../services/session'

const originalAdapter = api.defaults.adapter
const admin = { id: 'admin', fullName: 'Quản trị', email: 'admin@example.test', role: 'ROLE_ADMIN' }
const session = { token: 'signed-test-token', user: admin }

const respond: AxiosAdapter = async config => ({
  data: { success: true, data: { user: admin, accessToken: session.token } },
  config, status: 200, statusText: 'OK', headers: new AxiosHeaders(),
})

afterEach(() => {
  api.defaults.adapter = originalAdapter
  setSession(null)
})

describe('phiên Web Admin', () => {
  it('chỉ nhận phiên quản trị', async () => {
    api.defaults.adapter = respond
    await expect(loginAdmin(' admin@example.test ', 'password')).resolves.toEqual(session)

    api.defaults.adapter = async config => ({
      ...(await respond(config)),
      data: { success: true, data: { accessToken: 'student-token', user: { ...admin, role: 'ROLE_STUDENT' } } },
    })
    await expect(loginAdmin('student@example.test', 'password')).rejects.toThrow('quản trị')
    expect(getSession()).toBeNull()
  })

  it('gửi JWT và xóa phiên khi request đã xác thực nhận 401', async () => {
    setSession(session)
    api.defaults.adapter = async config => {
      expect(config.headers.get('Authorization')).toBe('Bearer signed-test-token')
      const response = { config, status: 401, statusText: 'Unauthorized', data: {}, headers: {} }
      throw new AxiosError('Unauthorized', 'TEST', config, undefined, response)
    }
    await expect(request({ url: '/admin/overview' })).rejects.toThrow('Unauthorized')
    expect(getSession()).toBeNull()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })
})
