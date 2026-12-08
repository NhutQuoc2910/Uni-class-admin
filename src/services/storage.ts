import { parseFileName } from '../utils/download'
import { api } from './api'
import { getSession } from './session'

const STORAGE_PATH = /^\/api\/v1\/storage\/files\/(?:materials|assignments|submissions)\/([^/?#\\\s]+)$/

export function academicFileName(path: string): string | null {
  const match = STORAGE_PATH.exec(path)
  if (match?.[0] !== path) return null

  try {
    const name = decodeURIComponent(match[1])
    if (!name.trim() || name === '.' || name.includes('..') || /[/\\%\x00-\x1f\x7f]/.test(name)) return null
    return name
  } catch {
    return null
  }
}

export async function downloadAcademicFile(path: string, fallbackName: string): Promise<void> {
  if (!academicFileName(path)) throw new Error('Liên kết không hợp lệ')
  const session = getSession()
  if (!session) throw new Error('Vui lòng đăng nhập để tải tệp.')

  // Send only the validated route suffix through the configured API base.
  const response = await api.get<Blob>(path.slice('/api/v1'.length), {
    responseType: 'blob',
    timeout: 30_000,
  })
  if (getSession() !== session) return

  const objectUrl = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = parseFileName(response.headers['content-disposition'], fallbackName)
  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    // The browser may start reading from the object URL after the click handler returns.
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
  }
}
