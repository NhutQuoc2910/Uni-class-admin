import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Eye, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { ConfirmAction } from '../components/common/ConfirmAction'
import { DeleteConfirmation } from '../components/common/DeleteConfirmation'
import { refreshClassData } from '../components/classes/refreshClassData'
import { CustomSelect } from '../components/common/CustomSelect'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { TableSkeleton } from '../components/common/Skeleton'
import { StatusBadge } from '../components/common/StatusBadge'
import { CreateUserForm, EditUserForm } from '../components/users/UserForm'
import { UserDetailDrawer } from '../components/users/UserDetailDrawer'
import { useDetailParam } from '../hooks/useDetailParam'
import { useCsvExport } from '../hooks/useCsvExport'
import { errorMessage, isUncertainWrite } from '../services/api'
import { getSession, useSession, type AdminSession } from '../services/session'
import {
  deleteUser,
  getUserDetail,
  listUsers,
  setUserArchived,
  setUserStatus,
  type AdminUser,
  type AdminUserDetail,
  type UserRole,
  type UserLifecycleStatus,
} from '../services/userService'

const statusActions = {
  lock: { label: 'Khóa tài khoản', confirm: 'Xác nhận khóa', done: 'Đã khóa tài khoản.' },
  unlock: { label: 'Mở khóa tài khoản', confirm: 'Xác nhận mở khóa', done: 'Đã mở khóa tài khoản.' },
  archive: { label: 'Lưu trữ tài khoản', confirm: 'Xác nhận lưu trữ', done: 'Đã lưu trữ tài khoản.' },
  restore: { label: 'Khôi phục tài khoản', confirm: 'Xác nhận khôi phục', done: 'Đã khôi phục tài khoản về trạng thái khóa.' },
}
type StatusAction = keyof typeof statusActions

function primaryAction(user: AdminUser): StatusAction {
  if (user.lifecycleStatus === 'ARCHIVED') return 'restore'
  return user.status === 'ACTIVE' ? 'lock' : 'unlock'
}

interface StatusMutationInput {
  id: string
  action: StatusAction
  sentSession: AdminSession | null
}

export function UsersPage() {
  const [draft, setDraft] = useState('')
  const [q, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<UserLifecycleStatus | ''>('')
  const [drawerUserId, setDrawerUserId] = useDetailParam('userId')
  const [selected, setSelected] = useState<{ user: AdminUser; action: StatusAction } | null>(null)
  const [deleting, setDeleting] = useState<AdminUser | null>(null)
  const [userForm, setUserForm] = useState<'create' | AdminUserDetail | null>(null)
  const [message, setMessage] = useState('')
  const [manualRefreshing, setManualRefreshing] = useState(false)
  const currentSession = useSession()
  const { exporting, exportError, exportNotice, runExport } = useCsvExport()
  const client = useQueryClient()

  const statusFilters = status === 'ARCHIVED' ? { lifecycleStatus: status }
    : status ? { status, lifecycleStatus: status } : { status }

  const users = useQuery({
    queryKey: ['users', q, role, status, page],
    queryFn: ({ signal }) => listUsers({ q, role, ...statusFilters, page }, signal),
  })

  const userDetail = useQuery({
    queryKey: ['user', drawerUserId],
    queryFn: ({ signal }) => getUserDetail(drawerUserId!, signal),
    enabled: drawerUserId !== null,
  })

  function refreshAccountData(id: string) {
    return Promise.all([
      client.invalidateQueries({ queryKey: ['users'] }),
      client.invalidateQueries({ queryKey: ['user', id] }),
      client.invalidateQueries({ queryKey: ['overview'] }),
      client.invalidateQueries({ queryKey: ['class-account-search'] }),
      client.invalidateQueries({ queryKey: ['admin-search'] }),
      client.invalidateQueries({ queryKey: ['academic-units'] }),
      client.invalidateQueries({ queryKey: ['audit-events'] }),
    ])
  }

  function finishForm(user: AdminUser, notice: string) {
    setUserForm(null)
    setMessage(notice)
    if ('enrolledClassCount' in user) client.setQueryData(['user', user.id], user)
    void refreshAccountData(user.id)
  }

  const statusChange = useMutation({
    mutationFn: ({ id, action }: StatusMutationInput) =>
      action === 'archive' || action === 'restore'
        ? setUserArchived(id, action === 'archive')
        : setUserStatus(id, action === 'lock' ? 'LOCKED' : 'ACTIVE'),
    onError: (error, { id, sentSession }) => {
      if (sentSession && getSession() === sentSession && isUncertainWrite(error)) {
        void client.invalidateQueries({ queryKey: ['users'], refetchType: 'none' })
        void client.invalidateQueries({ queryKey: ['overview'], refetchType: 'none' })
        void client.invalidateQueries({ queryKey: ['user', id], exact: true, refetchType: 'none' })
      }
    },
    onSuccess: async (updated, variables) => {
      if (!variables.sentSession || getSession() !== variables.sentSession) {
        return
      }
      setSelected(null)
      setMessage(statusActions[variables.action].done)
      client.setQueryData<AdminUserDetail>(['user', updated.id], prev =>
        prev ? { ...prev, status: updated.status, lifecycleStatus: updated.lifecycleStatus } : prev,
      )
      await refreshAccountData(updated.id)
    },
  })

  const write = statusChange.variables
  const uncertain = statusChange.isError && isUncertainWrite(statusChange.error) &&
    !!write?.sentSession && write.sentSession === currentSession

  async function refreshStatus() {
    if (!uncertain || !write || getSession() !== write.sentSession || manualRefreshing) return

    setManualRefreshing(true)
    try {
      const queryKey = ['user', write.id]
      await client.cancelQueries({ queryKey, exact: true })
      if (getSession() !== write.sentSession) return

      const results = await Promise.allSettled([
        users.refetch({ throwOnError: true }),
        client.fetchQuery({
          queryKey,
          staleTime: 0,
          queryFn: async ({ signal }) => {
            const detail = await getUserDetail(write.id, signal)
            if (detail.id !== write.id) throw new Error('Phản hồi không khớp tài khoản đã thao tác.')
            return detail
          },
        }),
      ])
      if (getSession() === write.sentSession && results.every(result => result.status === 'fulfilled')) {
        statusChange.reset()
        setSelected(null)
        setMessage('Đã tải lại trạng thái tài khoản.')
      }
    } finally {
      setManualRefreshing(false)
    }
  }

  function openConfirm(user: AdminUser, action = primaryAction(user)) {
    if (uncertain || statusChange.isPending || manualRefreshing) return
    statusChange.reset()
    setMessage('')
    setSelected({ user, action })
  }

  return (
    <div className="page-stack">
      {message && <p className="success-notice" role="status">{message}</p>}
      {exportNotice && <p className="success-notice" role="status">{exportNotice}</p>}
      {exportError && <div className="bento-card error-notice" role="alert">{exportError}</div>}
      {uncertain && !selected && (
        <div className="bento-card notice" role="alert">
          <p>Hãy tải lại trạng thái trước khi đổi khóa tài khoản.</p>
          <button
            type="button"
            className="button secondary"
            disabled={manualRefreshing}
            onClick={() => void refreshStatus()}
          >
            Tải lại trạng thái
          </button>
        </div>
      )}

      <section className="bento-card overflow-hidden" aria-label="Danh sách tài khoản">
        <form
          className="filters"
          onSubmit={event => {
            event.preventDefault()
            setSearch(draft.trim())
            setPage(0)
          }}
        >
          <label className="field search-field">
            Tìm tài khoản
            <input
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder="Tên, email, MSSV hoặc MGV"
            />
          </label>
          <button type="submit" className="button secondary">
            <Search size={16} aria-hidden="true" /> Tìm kiếm
          </button>
          <CustomSelect
            label="Vai trò"
            value={role}
            options={[
              { value: '', label: 'Tất cả vai trò' },
              { value: 'ROLE_STUDENT', label: 'Sinh viên' },
              { value: 'ROLE_LECTURER', label: 'Giảng viên' },
            ]}
            onChange={nextRole => {
              setRole(nextRole as UserRole | '')
              setPage(0)
            }}
          />
          <CustomSelect
            label="Trạng thái"
            value={status}
            options={[
              { value: '', label: 'Chưa lưu trữ' },
              { value: 'ACTIVE', label: 'Đang hoạt động' },
              { value: 'LOCKED', label: 'Đã khóa' },
              { value: 'ARCHIVED', label: 'Đã lưu trữ' },
            ]}
            onChange={nextStatus => {
              setStatus(nextStatus as UserLifecycleStatus | '')
              setPage(0)
            }}
          />
          <div className="pt-5 ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              className="button secondary"
              disabled={exporting}
              onClick={() =>
                void runExport({
                  url: '/admin/exports/users',
                  params: { q, role, ...statusFilters },
                  fallbackFileName: 'uniclass-users.csv',
                })
              }
            >
              <Download size={16} aria-hidden="true" />
              {exporting ? 'Đang xuất...' : 'Xuất CSV'}
            </button>
            <button type="button" className="button primary" onClick={() => {
              setMessage('')
              setUserForm('create')
            }}>
              <Plus size={16} aria-hidden="true" /> Tạo tài khoản
            </button>
          </div>
        </form>

        <QueryState
          loading={users.isPending}
          error={users.error}
          retry={() => void users.refetch()}
          skeleton={<TableSkeleton rows={6} cols={5} />}
        >
          {users.data?.items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Họ tên</th>
                    <th scope="col">Vai trò</th>
                    <th scope="col">MSSV/MGV</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {users.data.items.map(user => {
                    const userCode = user.role === 'ROLE_LECTURER'
                      ? user.lecturerId || '—'
                      : user.studentId || '—'
                    return (
                      <tr key={user.id}>
                        <th scope="row">
                          <button
                            type="button"
                            className="text-left hover:underline font-bold text-[var(--text-primary)]"
                            onClick={() => setDrawerUserId(user.id)}
                          >
                            {user.fullName}
                          </button>
                          <small className="font-mono-num">{user.email}</small>
                        </th>
                        <td className="cell-nowrap">{user.role === 'ROLE_STUDENT' ? 'Sinh viên' : 'Giảng viên'}</td>
                        <td className="font-mono-num cell-nowrap">{userCode}</td>
                        <td className="cell-nowrap"><StatusBadge status={user.lifecycleStatus ?? user.status} /></td>
                        <td className="cell-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="button secondary small"
                              onClick={() => setDrawerUserId(user.id)}
                            >
                              <Eye size={14} aria-hidden="true" /> Chi tiết
                            </button>
                            <button
                              type="button"
                              className="button secondary small"
                              disabled={uncertain || statusChange.isPending || users.isFetching}
                              onClick={() => openConfirm(user)}
                            >
                              {statusActions[primaryAction(user)].label}
                            </button>
                            <button type="button" className="button danger small"
                              disabled={uncertain || statusChange.isPending || users.isFetching}
                              onClick={() => { setMessage(''); setDeleting(user) }}>
                              Xóa tài khoản
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="notice">Chưa tìm thấy tài khoản phù hợp.</p>
          )}
          {users.data && <Pagination data={users.data} onPage={setPage} />}
        </QueryState>
      </section>

      {drawerUserId && (
        <UserDetailDrawer
          userId={drawerUserId}
          detail={userDetail.data}
          loading={userDetail.isPending}
          error={userDetail.error}
          onRetry={() => void userDetail.refetch()}
          onClose={() => setDrawerUserId(null)}
          onToggleStatus={openConfirm}
          onArchive={user => openConfirm(user, 'archive')}
          onEdit={setUserForm}
          actionDisabled={uncertain || statusChange.isPending || users.isFetching || userDetail.isFetching}
          disableDismiss={selected !== null || deleting !== null || userForm !== null || statusChange.isPending}
          uncertain={uncertain}
          refreshing={manualRefreshing}
          onRefreshStatus={() => void refreshStatus()}
        />
      )}

      {userForm === 'create' && <CreateUserForm onDismiss={() => setUserForm(null)} onSaved={finishForm} />}
      {userForm && userForm !== 'create' && <EditUserForm detail={userForm} onDismiss={() => setUserForm(null)} onSaved={finishForm} />}

      {deleting && <DeleteConfirmation title="Xóa tài khoản"
        remove={() => deleteUser(deleting.id)} verify={() => getUserDetail(deleting.id)}
        onDismiss={() => setDeleting(null)} onDeleted={() => {
          if (drawerUserId === deleting.id) setDrawerUserId(null)
          setDeleting(null)
          setMessage('Đã xóa tài khoản.')
          setPage(0)
          void refreshAccountData(deleting.id)
          void refreshClassData(client)
        }}>
        Xóa vĩnh viễn <strong>{deleting.fullName}</strong>?
        {deleting.role === 'ROLE_LECTURER'
          ? ' Các lớp và dữ liệu học tập được giữ lại. Các lớp đang phụ trách sẽ chuyển sang Chưa phân công.'
          : ' Sinh viên sẽ bị gỡ khỏi các lớp. Bài nộp, điểm và kết quả điểm danh của sinh viên sẽ bị xóa.'}
      </DeleteConfirmation>}

      {selected && (
        <ConfirmAction
          title={statusActions[selected.action].label}
          confirmLabel={statusActions[selected.action].confirm}
          error={statusChange.isError ? errorMessage(statusChange.error) : ''}
          uncertain={uncertain}
          pending={statusChange.isPending || manualRefreshing}
          onDismiss={() => setSelected(null)}
          onConfirm={() => statusChange.mutate({
            id: selected.user.id,
            action: selected.action,
            sentSession: getSession(),
          })}
          onRefresh={() => void refreshStatus()}
        >
          {statusActions[selected.action].label} của <strong>{selected.user.fullName}</strong>?
          {selected.action === 'archive' && ' Lịch sử lớp, bài nộp và điểm danh được giữ lại.'}
          {selected.action === 'restore' && ' Tài khoản sẽ ở trạng thái khóa sau khi khôi phục.'}
        </ConfirmAction>
      )}
    </div>
  )
}
