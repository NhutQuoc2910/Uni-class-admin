import { Download, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { errorMessage, responseStatus } from '../../services/api'
import { academicFileName, downloadAcademicFile } from '../../services/storage'

function externalHref(path: string): string | null {
  if (!/^https?:\/\//i.test(path)) return null
  try {
    const url = new URL(path)
    return url.username || url.password ? null : url.href
  } catch {
    return null
  }
}

export function AcademicFileAction({
  path,
  label,
  className,
  showIcon = false,
}: {
  path: string
  label: string
  className: string
  showIcon?: boolean
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const fileName = academicFileName(path)

  async function download(fallbackName: string) {
    setPending(true)
    setError('')
    try {
      await downloadAcademicFile(path, fallbackName)
    } catch (failure) {
      const status = responseStatus(failure)
      if (status === 403) {
        setError('Bạn không có quyền tải tệp này.')
      } else if (status === 404) {
        setError('Không tìm thấy tệp.')
      } else {
        setError(errorMessage(failure))
      }
    } finally {
      setPending(false)
    }
  }

  if (fileName) {
    return (
      <div>
        <button className={className} type="button" disabled={pending} onClick={() => void download(fileName)}>
          {showIcon && <Download size={14} aria-hidden="true" />}
          {pending ? 'Đang tải…' : `Tải ${label}`}
        </button>
        {error && <p className="error-text text-xs whitespace-normal" role="alert">{error}</p>}
      </div>
    )
  }

  const href = externalHref(path)
  if (!href) {
    return <span className="text-xs font-semibold text-[var(--text-secondary)]">Liên kết không hợp lệ</span>
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {showIcon && <ExternalLink size={14} aria-hidden="true" />}
      Mở {label}
    </a>
  )
}
