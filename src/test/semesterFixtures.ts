import type { AdminSemester } from '../services/semesterService'

export const FIRST_SEMESTER_ID = '12345678-1234-1234-1234-123456789abc'
export const SECOND_SEMESTER_ID = '23456789-2345-2345-2345-23456789abcd'

export function semesterFixture(id: string, name: string, startDate: string | null = null): AdminSemester {
  return {
    id,
    name,
    startDate,
    endDate: null,
    enrollmentOpenAt: null,
    enrollmentCloseAt: null,
    autoArchiveAt: null,
    archivedAt: null,
    status: 'ACTIVE',
    effectiveStatus: 'ACTIVE',
    classCount: 1,
    activeClassCount: 1,
    requiresConfiguration: true,
    defaultSelected: false,
  }
}
