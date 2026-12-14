export const studentAttendanceSummary = {
  plannedLessonCount: 10,
  completedLessonCount: 7,
  closedSessionCount: 5,
  presentCount: 4,
  expectedCount: 7,
  recordedAbsentCount: 2,
  plannedExpectedCount: 10,
  rate: 57.1,
}

export const classAttendanceSummary = {
  ...studentAttendanceSummary,
  presentCount: 80,
  expectedCount: 140,
  recordedAbsentCount: 41,
  plannedExpectedCount: 200,
}
