import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { listUsers, type AdminUser, type UserRole } from '../../services/userService'

export type AccountChoice = Pick<AdminUser, 'id' | 'fullName'>

export function ClassAccountPicker({ role, value, onChange }: {
  role: UserRole
  value: AccountChoice | null
  onChange: (account: AccountChoice | null) => void
}) {
  const label = role === 'ROLE_STUDENT' ? 'Sinh viên' : 'Giảng viên phụ trách'
  const listId = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [keyword, setKeyword] = useState('')
  const [active, setActive] = useState(-1)
  const q = draft?.trim() ?? ''
  const ready = Boolean(q) && q === keyword

  useEffect(() => {
    if (!q) return
    const timer = window.setTimeout(() => setKeyword(q), 200)
    return () => window.clearTimeout(timer)
  }, [q])

  const results = useQuery({
    queryKey: ['class-account-search', role, keyword],
    queryFn: ({ signal }) => listUsers({ q: keyword, role, status: 'ACTIVE', page: 0 }, signal),
    enabled: ready,
    retry: false,
  })
  const items = ready ? results.data?.items.filter(item =>
    item.role === role && (item.lifecycleStatus ?? item.status) === 'ACTIVE') ?? [] : []

  function close() {
    setDraft(null)
    setActive(-1)
    setKeyword('')
  }

  function select(account: AdminUser) {
    onChange(account)
    close()
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (!q || event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const item = items[active] ?? items[0]
      if (item) select(item)
    } else if (items.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      const next = event.key === 'ArrowDown' ? (active + 1) % items.length
        : (active <= 0 ? items.length - 1 : active - 1)
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' })
    }
  }

  return (
    <div onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close() }}>
      <label className="field">
        {label}
        <input
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={Boolean(q)}
          aria-controls={q ? listId : undefined}
          aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          placeholder={role === 'ROLE_STUDENT' ? 'Tìm theo tên, email hoặc MSSV' : 'Tìm theo tên hoặc email'}
          value={draft ?? value?.fullName ?? ''}
          onChange={event => {
            if (value) onChange(null)
            setDraft(event.target.value)
            setActive(-1)
          }}
          onKeyDown={handleKey}
        />
      </label>
      {q && (
        <div className="bento-inset mt-1 text-sm">
          <ul id={listId} role="listbox" aria-label={label} className="max-h-44 overflow-y-auto">
            {items.map((item, index) => (
              <li
                key={item.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className="cursor-pointer px-3 py-2 hover:bg-[var(--bg-elevated)] aria-selected:bg-[var(--bg-elevated)]"
                onMouseDown={event => event.preventDefault()}
                onClick={() => select(item)}
              >
                <strong className="block">{item.fullName}</strong>
                <small className="block break-all text-[var(--text-secondary)]">
                  {item.email}{role === 'ROLE_STUDENT' && item.studentId && ` · ${item.studentId}`}
                </small>
              </li>
            ))}
          </ul>
          {(!ready || results.isPending) && <p role="status" className="p-3">Đang tìm…</p>}
          {ready && results.isSuccess && !items.length && <p role="status" className="p-3">Không tìm thấy tài khoản phù hợp.</p>}
          {ready && results.isError && (
            <div className="flex items-center justify-between gap-2 p-3" role="alert">
              Tìm kiếm chưa thành công.
              <button type="button" className="button secondary small" onClick={() => void results.refetch()}>
                Thử lại
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
