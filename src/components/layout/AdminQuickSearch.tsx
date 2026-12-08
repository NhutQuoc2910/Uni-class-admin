import { useQuery } from '@tanstack/react-query'
import { Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { searchAdmin, searchLabels, searchResultPath, type AdminSearchItem } from '../../services/searchService'

export function AdminQuickSearch() {
  const navigate = useNavigate()
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [keyword, setKeyword] = useState('')
  const [active, setActive] = useState(-1)
  const q = draft.trim()
  const showList = open && Array.from(q).length >= 2

  useEffect(() => {
    if (!showList) return
    const timer = window.setTimeout(() => setKeyword(q), 250)
    return () => window.clearTimeout(timer)
  }, [q, showList])

  useEffect(() => {
    if (expanded) input.current?.focus()
  }, [expanded])

  const ready = showList && keyword === q
  const results = useQuery({
    queryKey: ['admin-search', keyword],
    queryFn: ({ signal }) => searchAdmin(keyword, signal),
    enabled: ready,
    retry: false,
  })
  const items = ready ? results.data?.items ?? [] : []

  function close() {
    setOpen(false)
    setExpanded(false)
    setActive(-1)
    setDraft('')
    setKeyword('')
  }

  function dismiss() {
    if (expanded) trigger.current?.focus()
    else input.current?.focus()
    close()
  }

  function select(item: AdminSearchItem) {
    close()
    navigate(searchResultPath(item))
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      input.current?.focus()
      setOpen(false)
      setActive(-1)
    } else if (items.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      const next = event.key === 'ArrowDown' ? (active + 1) % items.length
        : (active <= 0 ? items.length - 1 : active - 1)
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' })
    } else if (event.key === 'Enter' && items.length) {
      event.preventDefault()
      select(items[active] ?? items[0])
    }
  }

  return (
    <div className={`quick-search${expanded ? ' expanded' : ''}`}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close() }}>
      <button ref={trigger} type="button" className="quick-search-trigger button secondary small"
        aria-label="Mở tìm kiếm nhanh" aria-expanded={expanded}
        onClick={() => { setExpanded(true); setOpen(true) }}>
        <Search size={18} aria-hidden="true" />
      </button>
      <div className="quick-search-field">
        <Search size={16} aria-hidden="true" />
        <input ref={input} role="combobox" aria-label="Tìm trong UniClass"
          aria-autocomplete="list" aria-expanded={showList} aria-controls={showList ? listId : undefined}
          aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
          placeholder="Tìm trong UniClass…" autoComplete="off" value={draft}
          onFocus={() => setOpen(true)} onKeyDown={handleKey}
          onChange={event => {
            const value = event.target.value
            if (value.trim() !== q) setKeyword('')
            setDraft(value)
            setActive(-1)
            setOpen(true)
          }} />
        {expanded && <button type="button" aria-label="Đóng tìm kiếm" onClick={dismiss}>
          <X size={16} aria-hidden="true" />
        </button>}
      </div>
      {showList && <div className="quick-search-popup">
        <ul id={listId} role="listbox" aria-label="Gợi ý tìm kiếm">
          {items.map((item, i) => (
            <li key={item.type + item.id} id={`${listId}-${i}`} role="option" aria-selected={active === i}
              onMouseDown={event => event.preventDefault()} onClick={() => select(item)}>
              <span className="quick-search-copy"><strong>{item.title}</strong><small>{item.subtitle}</small></span>
              <span className="quick-search-kind">{searchLabels[item.type]}</span>
            </li>
          ))}
        </ul>
        {!ready || results.isPending ? <p role="status">Đang tìm…</p>
          : results.isError ? <div role="alert" className="quick-search-feedback">
            Tìm kiếm chưa thành công.
            <button type="button" className="button secondary small" onClick={() => void results.refetch()}>Thử lại</button>
          </div>
          : !items.length && <p role="status">Không tìm thấy kết quả.</p>}
      </div>}
    </div>
  )
}
