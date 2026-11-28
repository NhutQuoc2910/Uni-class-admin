import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { ConfirmAction } from '../components/common/ConfirmAction'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { StatusBadge } from '../components/common/StatusBadge'
import { errorMessage, responseStatus } from '../services/api'
import { listUsers, setUserStatus, type AdminUser, type UserRole, type UserStatus } from '../services/userService'

export function UsersPage() {
  const [draft, setDraft] = useState('')
  const [q, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<UserStatus | ''>('')
  const [selected, setSelected] = useState<AdminUser | null>(null)
  const [message, setMessage] = useState('')
  const client = useQueryClient()
  const users = useQuery({
    queryKey: ['users', q, role, status, page],
    queryFn: ({ signal }) => listUsers({ q, role, status, page }, signal),
  })
  const statusChange = useMutation({
    mutationFn: ({ id, next }: { id: string; next: UserStatus }) => setUserStatus(id, next),
    onSuccess: async updated => {
      setSelected(null)
      setMessage(updated.status === 'LOCKED' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.')
      await client.invalidateQueries({ queryKey: ['users'] })
    },
  })
  const locking = selected?.status === 'ACTIVE'
  const uncertain = statusChange.isError && responseStatus(statusChange.error) === undefined

  return (
    <div className="page-stack">
      <header className="page-heading"><h1>Tài khoản</h1><p>Quản lý tài khoản sinh viên và giảng viên.</p></header>
      {message && <p className="success-notice" role="status">{message}</p>}
      <section className="surface" aria-label="Danh sách tài khoản">
        <form className="filters" onSubmit={event => { event.preventDefault(); setSearch(draft.trim()); setPage(0) }}>
          <label className="field search-field">Tìm tài khoản
            <input value={draft} onChange={event => setDraft(event.target.value)} placeholder="Tên, email hoặc mã sinh viên" />
          </label>
          <button type="submit" className="button secondary"><Search size={16} aria-hidden="true" /> Tìm kiếm</button>
          <label className="field">Vai trò
            <select value={role} onChange={event => { setRole(event.target.value as UserRole | ''); setPage(0) }}>
              <option value="">Tất cả vai trò</option>
              <option value="ROLE_STUDENT">Sinh viên</option>
              <option value="ROLE_LECTURER">Giảng viên</option>
            </select>
          </label>
          <label className="field">Trạng thái
            <select value={status} onChange={event => { setStatus(event.target.value as UserStatus | ''); setPage(0) }}>
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đã khóa</option>
            </select>
          </label>
        </form>
        <QueryState loading={users.isPending} error={users.error} retry={() => void users.refetch()}>
          {users.data?.items.length ? <div className="table-scroll">
            <table>
              <thead><tr><th scope="col">Họ tên</th><th scope="col">Vai trò</th>
                <th scope="col">Mã sinh viên</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
              <tbody>{users.data.items.map(user => <tr key={user.id}>
                <th scope="row"><b>{user.fullName}</b><small>{user.email}</small></th>
                <td>{user.role === 'ROLE_STUDENT' ? 'Sinh viên' : 'Giảng viên'}</td>
                <td>{user.studentId || '—'}</td>
                <td><StatusBadge status={user.status} /></td>
                <td><button type="button" className="button secondary small" onClick={() => {
                  statusChange.reset()
                  setMessage('')
                  setSelected(user)
                }}>{user.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}</button></td>
              </tr>)}</tbody>
            </table>
          </div> : <p className="notice">Chưa tìm thấy tài khoản phù hợp.</p>}
          {users.data && <Pagination data={users.data} onPage={setPage} />}
        </QueryState>
      </section>
      {selected && <ConfirmAction title={locking ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
        confirmLabel={locking ? 'Xác nhận khóa' : 'Xác nhận mở khóa'}
        error={statusChange.isError ? errorMessage(statusChange.error) : ''}
        uncertain={uncertain}
        pending={statusChange.isPending || (uncertain && users.isFetching)}
        onDismiss={() => setSelected(null)}
        onConfirm={() => statusChange.mutate({ id: selected.id, next: locking ? 'LOCKED' : 'ACTIVE' })}
        onRefresh={() => void users.refetch().then(result => {
          if (result.isSuccess) {
            setSelected(null)
            setMessage('Đã tải lại trạng thái tài khoản.')
          }
        })}>
        {locking ? 'Khóa' : 'Mở khóa'} tài khoản của <strong>{selected.fullName}</strong>?
      </ConfirmAction>}
    </div>
  )
}
