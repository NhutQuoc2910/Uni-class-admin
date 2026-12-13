import axios from 'axios'
import { parseFileName } from '../utils/download'
import { api, errorMessage } from './api'
import { getSession } from './session'

interface ExportCsvOptions {
  url: string
  params?: Record<string, string | number | boolean | undefined | null>
  fallbackFileName: string
}

async function readBlobAsText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text()
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result ?? ''))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(blob, 'UTF-8')
    })
  }
  return new Response(blob).text()
}

function isBlobLike(value: unknown): value is Blob {
  if (typeof value !== 'object' || value === null) return false
  return (
    value instanceof Blob ||
    Object.prototype.toString.call(value) === '[object Blob]' ||
    typeof (value as Blob).text === 'function'
  )
}

async function extractBlobError(error: unknown): Promise<Error> {
  if (axios.isAxiosError(error) && isBlobLike(error.response?.data)) {
    try {
      const rawText = await readBlobAsText(error.response.data)
      const parsed = JSON.parse(rawText) as { message?: string }
      if (parsed?.message) {
        return new Error(parsed.message)
      }
    } catch {
      // Fallback to generic status/network message when error payload is not JSON
    }
  }
  return new Error(errorMessage(error))
}

export async function downloadAdminCsv({ url, params, fallbackFileName }: ExportCsvOptions): Promise<string | null> {
  const sentSession = getSession()
  const cleanParams = Object.fromEntries(
    Object.entries(params ?? {}).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  )

  if (cleanParams.semesterId) delete cleanParams.semester

  try {
    const response = await api.get<Blob>(url, {
      params: cleanParams,
      responseType: 'blob',
      timeout: 30_000,
    })

    if (!sentSession || getSession() !== sentSession) {
      return null
    }

    const fileName = parseFileName(response.headers['content-disposition'], fallbackFileName)
    const objectUrl = URL.createObjectURL(response.data)
    try {
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = fileName
      link.rel = 'noopener'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
    return fileName
  } catch (error) {
    throw await extractBlobError(error)
  }
}
