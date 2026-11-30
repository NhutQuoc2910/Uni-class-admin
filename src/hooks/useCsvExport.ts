import { useState } from 'react'
import { downloadAdminCsv } from '../services/exportService'
import { getSession } from '../services/session'

export function useCsvExport<K extends string = string>() {
  const [exportingKey, setExportingKey] = useState<K | null>(null)
  const [exportError, setExportError] = useState('')
  const [exportNotice, setExportNotice] = useState('')

  async function runExport(
    options: {
      url: string
      params?: Record<string, string | number | boolean | undefined | null>
      fallbackFileName: string
    },
    key: K = 'default' as K,
  ) {
    const sentSession = getSession()
    setExportError('')
    setExportNotice('')
    setExportingKey(key)
    try {
      const fileName = await downloadAdminCsv(options)
      if (!sentSession || getSession() !== sentSession) return
      if (fileName) {
        setExportNotice(`Đã xuất tệp ${fileName}.`)
      }
    } catch (error) {
      if (!sentSession || getSession() !== sentSession) return
      setExportError(error instanceof Error ? error.message : 'Không thể xuất tệp CSV.')
    } finally {
      if (sentSession && getSession() === sentSession) {
        setExportingKey(null)
      }
    }
  }

  return {
    exporting: exportingKey !== null,
    exportingKey,
    exportError,
    exportNotice,
    clearExportFeedback: () => {
      setExportError('')
      setExportNotice('')
    },
    runExport,
  }
}
