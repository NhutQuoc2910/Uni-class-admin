import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AdminLayout } from './components/layout/AdminLayout'
import { AcademicUnitsPage } from './pages/AcademicUnitsPage'
import { AcademicsPage } from './pages/AcademicsPage'
import { AdminAuditPage } from './pages/AdminAuditPage'
import { AttendancePage } from './pages/AttendancePage'
import { ClassDetailPage } from './pages/ClassDetailPage'
import { ClassesPage } from './pages/ClassesPage'
import { SemestersPage } from './pages/SemestersPage'
import { UsersPage } from './pages/UsersPage'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { getSession, subscribeSession, useSession } from './services/session'

function AdminRoute() {
  const location = useLocation()
  const session = useSession()
  return session ? (
    <AdminLayout />
  ) : (
    <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  )
}

export function App() {
  const queryClient = useQueryClient()

  useEffect(() => subscribeSession(() => {
    if (!getSession()) {
      void queryClient.cancelQueries()
      queryClient.clear()
    }
  }), [queryClient])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AdminRoute />}>
        <Route index element={<DashboardPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="audit-events" element={<AdminAuditPage />} />
        <Route path="academic-units" element={<AcademicUnitsPage />} />
        <Route path="semesters" element={<SemestersPage />} />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="classes/:id" element={<ClassDetailPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="academics" element={<AcademicsPage />} />
        <Route path="*" element={<div className="bento-card notice">
          <h2>Không tìm thấy trang</h2><Link className="button secondary small" to="/">Về tổng quan</Link>
        </div>} />
      </Route>
    </Routes>
  )
}
