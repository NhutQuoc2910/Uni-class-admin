const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000

export function toVietnamInstant(value: string): string {
  const parts = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value)
  if (!parts || parts[1].startsWith('0000-')) throw new Error('Ngày hoặc giờ không hợp lệ.')
  const local = `${parts[1]}:${parts[2] ?? '00'}.${(parts[3] ?? '').padEnd(3, '0')}`
  const instant = new Date(`${local}+07:00`)
  if (!Number.isFinite(instant.getTime()) ||
      new Date(instant.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 23) !== local) {
    throw new Error('Ngày hoặc giờ không hợp lệ.')
  }
  return instant.toISOString()
}

export function fromVietnamInstant(value: string | null | undefined): string {
  if (!value) return ''
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return ''
  const local = new Date(timestamp + VIETNAM_OFFSET_MS).toISOString()
  if (local.endsWith(':00.000Z')) return local.slice(0, 16)
  return local.slice(0, local.endsWith('.000Z') ? 19 : 23)
}

export function formatVietnamDate(value: string | null | undefined): string {
  return value ? `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}` : ''
}

export function formatVietnamInstant(value: string | null | undefined): string {
  const local = fromVietnamInstant(value)
  return local ? `${formatVietnamDate(local)} ${local.slice(11, 16)}` : ''
}
