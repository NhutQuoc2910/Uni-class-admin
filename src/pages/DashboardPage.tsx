import { useQuery } from '@tanstack/react-query'
import { School, UsersRound } from 'lucide-react'
import { QueryState } from '../components/common/QueryState'
import { SemesterFilter } from '../components/common/SemesterFilter'
import { DashboardSkeleton } from '../components/common/Skeleton'
import { AttendanceAnalyticsCard } from '../components/dashboard/AttendanceAnalyticsCard'
import { KpiSparkCard } from '../components/dashboard/KpiSparkCard'
import { LowAttendanceAlertCard } from '../components/dashboard/LowAttendanceAlertCard'
import { RecentSessionsCard } from '../components/dashboard/RecentSessionsCard'
import { ScheduleHeatmapCard } from '../components/dashboard/ScheduleHeatmapCard'
import { SemiCircleGaugeCard } from '../components/dashboard/SemiCircleGaugeCard'
import { SubmissionGradingCard } from '../components/dashboard/SubmissionGradingCard'
import { useSemesterFilter, useSemesterPage } from '../hooks/useSemesterFilter'
import { getAttendanceByClass, getOverview } from '../services/dashboardService'

export function DashboardPage() {
  const { semesterId, ready, pageScope, filterProps } = useSemesterFilter()
  const [page, setPage] = useSemesterPage(pageScope)

  const overview = useQuery({
    queryKey: ['overview', semesterId],
    queryFn: ({ signal }) => getOverview(semesterId, signal),
    enabled: ready,
  })

  const attendance = useQuery({
    queryKey: ['attendance', semesterId, page],
    queryFn: ({ signal }) => getAttendanceByClass({ semesterId, page, size: 10 }, signal),
    enabled: ready,
  })

  return (
    <div className="page-stack">
      <div className="bento-card filters"><SemesterFilter {...filterProps} /></div>
      {ready && <QueryState
        loading={overview.isPending}
        error={overview.error}
        retry={() => void overview.refetch()}
        skeleton={<DashboardSkeleton />}
      >
        {overview.data && (
          <>
            <div className="bento-top-grid">
              <KpiSparkCard
                title="Tài khoản"
                value={overview.data.userCount}
                Icon={UsersRound}
                subItems={[
                  { label: 'SV', value: overview.data.studentCount },
                  { label: 'GV', value: overview.data.lecturerCount },
                  { label: 'Đã khóa', value: overview.data.lockedUserCount, tone: overview.data.lockedUserCount > 0 ? 'danger' : 'default' },
                ]}
                series={overview.data.weeklyNewUsers}
              />

              <KpiSparkCard
                title="Lớp & Học vụ"
                value={overview.data.classCount}
                Icon={School}
                subItems={[
                  { label: 'Hoạt động', value: overview.data.activeClassCount },
                  { label: 'Lưu trữ', value: overview.data.archivedClassCount },
                  { label: 'Bài tập', value: overview.data.assignmentCount },
                ]}
                series={overview.data.weeklyActivities}
              />

              <SemiCircleGaugeCard
                rate={overview.data.overallAttendanceRate}
                presentCount={overview.data.overallPresentCount}
                expectedCount={overview.data.overallExpectedCount}
                closedSessionCount={overview.data.closedSessionCount}
                openSessionCount={overview.data.openSessionCount}
              />
            </div>

            <div className="bento-mid-grid">
              <AttendanceAnalyticsCard
                trend={overview.data.attendanceTrend}
                attendanceData={attendance.data}
                attendanceLoading={attendance.isPending}
                attendanceError={attendance.error}
                onRetryAttendance={() => void attendance.refetch()}
                onPageChange={setPage}
              />

              <ScheduleHeatmapCard cells={overview.data.scheduleHeatmap} />
            </div>

            <div className="bento-bottom-grid">
              <SubmissionGradingCard
                submissionRate={overview.data.submissionRate}
                enrolledSubmittedCount={overview.data.enrolledSubmittedCount}
                expectedSubmissionCount={overview.data.expectedSubmissionCount}
                onTimeSubmittedCount={overview.data.onTimeSubmittedCount}
                lateSubmittedCount={overview.data.lateSubmittedCount}
                gradingRate={overview.data.gradingRate}
                gradedFileSubmissionCount={overview.data.gradedFileSubmissionCount}
                submissionCount={overview.data.submissionCount}
                ungradedSubmissionCount={overview.data.ungradedSubmissionCount}
                directGradedCount={overview.data.directGradedCount}
              />

              <RecentSessionsCard sessions={overview.data.recentSessions} semesterId={semesterId} />

              <LowAttendanceAlertCard
                totalCount={overview.data.lowAttendanceClassCount}
                classes={overview.data.lowAttendanceClasses}
                semesterId={semesterId}
              />
            </div>
          </>
        )}
      </QueryState>}
    </div>
  )
}
