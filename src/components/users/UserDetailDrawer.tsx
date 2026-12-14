import { Mail, Phone, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { AdminUser, AdminUserDetail } from '../../services/userService'
import { QueryState } from '../common/QueryState'
import { Skeleton } from '../common/Skeleton'
import { StatusBadge } from '../common/StatusBadge'

function formatDate(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function getInitial(name: string): string {
  const parts = name.trim().split(/\s+/)
  const last = parts[parts.length - 1]
  return last ? last.charAt(0).toUpperCase() : 'U'
}

export function UserDetailDrawer({
  userId,
  detail,
  loading,
  error,
  onRetry,
  onClose,
  onToggleStatus,
  onArchive,
  onEdit,
  actionDisabled,
  disableDismiss = false,
  uncertain = false,
  refreshing = false,
  onRefreshStatus,
}: {
  userId: string
  detail?: AdminUserDetail
  loading: boolean
  error: unknown
  onRetry: () => void
  onClose: () => void
  onToggleStatus: (user: AdminUser) => void
  onArchive: (user: AdminUser) => void
  onEdit: (detail: AdminUserDetail) => void
  actionDisabled: boolean
  disableDismiss?: boolean
  uncertain?: boolean
  refreshing?: boolean
  onRefreshStatus?: () => void
}) {
  const asideRef = useRef<HTMLElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeBtnRef.current?.focus()
    return () => {
      if (previous && previous.isConnected) {
        previous.focus()
      }
    }
  }, [])

  useEffect(() => {
    if (disableDismiss) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab' || !asideRef.current) return
      const focusables = Array.from(
        asideRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [disableDismiss, onClose])

  const codeLabel = detail?.role === 'ROLE_LECTURER'
    ? detail.lecturerId || 'Chưa cập nhật MGV'
    : detail?.studentId || 'Chưa cập nhật MSSV'

  return (
    <div className="drawer-backdrop" onClick={event => {
      if (!disableDismiss && event.target === event.currentTarget) onClose()
    }}>
      <aside
        ref={asideRef}
        role="dialog"
        aria-modal="true"
        aria-label="Hồ sơ tài khoản"
        className="drawer-panel"
        data-user-id={userId}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2>Hồ sơ tài khoản</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Thông tin định danh & học vụ chi tiết
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="button secondary small"
            onClick={onClose}
            aria-label="Đóng hồ sơ"
          >
            <X size={16} aria-hidden="true" />
            Đóng
          </button>
        </div>

        {uncertain && !disableDismiss && onRefreshStatus && (
          <div
            role="alert"
            className="bento-inset border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] p-3 flex flex-col gap-2"
          >
            <p className="text-xs font-semibold text-[var(--danger-text)]">
              Chưa xác nhận được kết quả. Hãy tải lại trạng thái trước khi đổi khóa tài khoản.
            </p>
            <button
              type="button"
              className="button secondary small w-fit"
              disabled={refreshing}
              onClick={onRefreshStatus}
            >
              Tải lại trạng thái
            </button>
          </div>
        )}

        <QueryState
          loading={loading}
          error={error}
          retry={onRetry}
          skeleton={
            <div className="grid gap-4">
              <Skeleton className="h-44 w-full rounded-[24px]" />
              <div className="grid grid-cols-2 gap-3">
                {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
              </div>
            </div>
          }
        >
          {detail && (
            <div className="grid gap-5">
              <div
                className="relative overflow-hidden rounded-[24px] p-5 text-white border border-[color-mix(in_srgb,#57707A_60%,transparent)]"
                style={{ background: 'var(--id-card-gradient)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#11212D] border-2 border-[#C5BAC4] text-xl font-extrabold text-[#C5BAC4]">
                      {getInitial(detail.fullName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#C5BAC4] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#06141B]">
                          {detail.role === 'ROLE_STUDENT' ? 'Sinh viên' : 'Giảng viên'}
                        </span>
                        <StatusBadge status={detail.lifecycleStatus ?? detail.status} />
                      </div>
                      <h3 className="mt-1.5 truncate text-base font-extrabold text-white">
                        {detail.fullName}
                      </h3>
                      <p className="font-mono-num text-xs text-[#9BA8AB] mt-0.5">
                        {detail.role === 'ROLE_LECTURER' ? 'MGV' : 'MSSV'}: {codeLabel}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-[color-mix(in_srgb,#4A5C6A_55%,transparent)] grid gap-2 text-xs">
                  <div className="flex items-center gap-2 text-[#CCD0CF]">
                    <Mail size={14} className="shrink-0 text-[#C5BAC4]" aria-hidden="true" />
                    <span className="font-mono-num truncate">{detail.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#CCD0CF]">
                    <Phone size={14} className="shrink-0 text-[#C5BAC4]" aria-hidden="true" />
                    <span className="font-mono-num">{detail.phone || 'Chưa cập nhật SĐT'}</span>
                  </div>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="bento-inset p-3">
                  <dt className="text-[11px] font-bold text-[var(--text-secondary)]">Khoa / Đơn vị</dt>
                  <dd className="mt-1 font-bold text-[var(--text-primary)]">{detail.faculty || '—'}</dd>
                </div>
                <div className="bento-inset p-3">
                  <dt className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {detail.role === 'ROLE_STUDENT' ? 'Khóa học' : 'Học vị / Học hàm'}
                  </dt>
                  <dd className="mt-1 font-bold text-[var(--text-primary)]">
                    {detail.role === 'ROLE_STUDENT'
                      ? detail.cohort || '—'
                      : [detail.academicDegree, detail.academicRank].filter(Boolean).join(' · ') || '—'}
                  </dd>
                </div>
                <div className="bento-inset p-3">
                  <dt className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {detail.role === 'ROLE_STUDENT' ? 'Chương trình' : 'Chức vụ'}
                  </dt>
                  <dd className="mt-1 font-bold text-[var(--text-primary)]">
                    {detail.role === 'ROLE_STUDENT' ? detail.educationProgram || '—' : detail.position || '—'}
                  </dd>
                </div>
                <div className="bento-inset p-3">
                  <dt className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {detail.role === 'ROLE_STUDENT' ? 'Lớp tham gia' : 'Lớp giảng dạy'}
                  </dt>
                  <dd className="font-mono-num mt-1 font-bold text-[var(--text-primary)]">
                    {detail.role === 'ROLE_STUDENT' ? detail.enrolledClassCount : detail.teachingClassCount} lớp
                  </dd>
                </div>
                <div className="bento-inset p-3 col-span-2">
                  <dt className="text-[11px] font-bold text-[var(--text-secondary)]">Ngày tạo tài khoản</dt>
                  <dd className="font-mono-num mt-1 font-bold text-[var(--text-primary)]">
                    {formatDate(detail.createdAt)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2">
                <button type="button" className="button secondary" disabled={actionDisabled} onClick={() => onEdit(detail)}>
                  Sửa hồ sơ
                </button>
                {detail.lifecycleStatus !== 'ARCHIVED' && (
                  <button type="button" className="button secondary" disabled={actionDisabled} onClick={() => onArchive(detail)}>
                    Lưu trữ tài khoản
                  </button>
                )}
                <button type="button" disabled={actionDisabled}
                  className={detail.status === 'ACTIVE' ? 'button danger' : 'button primary'}
                  onClick={() => onToggleStatus(detail)}>
                  {detail.lifecycleStatus === 'ARCHIVED' ? 'Khôi phục tài khoản' : detail.status === 'ACTIVE'
                    ? <><ShieldAlert size={16} aria-hidden="true" /> Khóa tài khoản</>
                    : <><ShieldCheck size={16} aria-hidden="true" /> Mở khóa tài khoản</>}
                </button>
              </div>
            </div>
          )}
        </QueryState>
      </aside>
    </div>
  )
}
