export interface AttendanceSummary {
  plannedLessonCount: number
  completedLessonCount: number
  closedSessionCount: number
  presentCount: number
  expectedCount: number
  recordedAbsentCount: number
  plannedExpectedCount: number
  rate: number | null
}

const number = new Intl.NumberFormat('vi-VN')
const percentage = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

export function formatAttendanceRate(rate: number | null): string {
  return rate === null ? '—' : `${percentage.format(rate)}%`
}

export function formatAttendanceCount(count: number | undefined): string {
  return count === undefined ? '—' : number.format(count)
}

export function formatAttendanceRatio(count: number, expectedCount: number): string {
  return `${number.format(count)}/${number.format(expectedCount)}`
}

export function formatRecordedAbsence(summary: AttendanceSummary | null | undefined) {
  if (!summary || summary.plannedExpectedCount === 0) {
    return { rate: '—', ratio: '—', exceedsThreshold: false }
  }

  const { recordedAbsentCount, plannedExpectedCount } = summary
  const rate = Math.round(recordedAbsentCount * 1000 / plannedExpectedCount) / 10
  return {
    rate: formatAttendanceRate(rate),
    ratio: formatAttendanceRatio(recordedAbsentCount, plannedExpectedCount),
    exceedsThreshold: recordedAbsentCount > plannedExpectedCount / 5,
  }
}
