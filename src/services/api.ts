import axios, { type AxiosRequestConfig } from 'axios'
import { getSession, setSession } from './session'

interface ApiResponse<T> {
  success: boolean
  code: number
  message?: string
  data: T
}

export interface AdminPage<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
}

export interface SemesterPage<T> extends AdminPage<T> {
  availableSemesters: string[]
}

export const api = axios.create({ baseURL: '/api/v1', timeout: 12_000 })

api.interceptors.request.use(config => {
  const session = getSession()
  if (session && config.url !== '/auth/login') {
    config.headers.set('Authorization', 'Bearer ' + session.token)
  }
  return config
})

api.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 401) {
    const session = getSession()
    if (session && error.config?.headers.get('Authorization') === 'Bearer ' + session.token) {
      setSession(null, 'expired')
    }
  }
  return Promise.reject(error)
})

export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const { data } = await api.request<ApiResponse<T>>(config)
  if (!data.success) throw new Error(data.message || 'Thao tác chưa thành công.')
  return data.data
}

export function errorMessage(error: unknown) {
  if (axios.isAxiosError<ApiResponse<never>>(error)) {
    if (error.response?.status === 403) {
      return error.response.data?.message || 'Bạn không có quyền thực hiện thao tác này.'
    }
    return error.response?.data?.message || 'Không thể kết nối máy chủ. Vui lòng thử lại.'
  }
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.'
}

export function responseCode(error: unknown): number | undefined {
  if (!axios.isAxiosError<{ code?: unknown }>(error)) return undefined
  const code = error.response?.data?.code
  return typeof code === 'number' && Number.isFinite(code) ? code : undefined
}

export function responseStatus(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined
}

export function isUncertainWrite(error: unknown) {
  const status = responseStatus(error)
  return status === undefined || status === 408 || status >= 500
}
