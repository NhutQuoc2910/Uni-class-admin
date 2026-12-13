import { expect, it } from 'vitest'
import { resolveSemesterSelection } from './semesterFilter'

it('resolves a legacy label with parentheses only to the fallback semester created by Flyway', () => {
  const semesters = [{ id: 'old-term', name: 'Học kỳ cũ chưa có tên' }]
  expect(resolveSemesterSelection(new URLSearchParams('semester=%28%29'), semesters))
    .toEqual({ kind: 'selected', semesterId: 'old-term' })
  expect(resolveSemesterSelection(new URLSearchParams('semester='), semesters))
    .toEqual({ kind: 'unresolved' })
})
