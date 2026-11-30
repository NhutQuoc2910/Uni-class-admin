import { request } from './api'
import type { AdminSession } from './session'

export async function loginAdmin(identifier: string, password: string): Promise<AdminSession> {
  const result = await request<{ accessToken: string; user: AdminSession['user'] }>({
    method: 'POST', url: '/auth/login', data: { identifier: identifier.trim(), password },
  })

  if (result.user?.role !== 'ROLE_ADMIN' || !result.accessToken) {
    throw new Error('Vui lòng đăng nhập bằng tài khoản quản trị.')
  }
  return { user: result.user, token: result.accessToken }
}
