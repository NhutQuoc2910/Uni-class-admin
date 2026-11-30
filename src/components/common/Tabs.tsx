import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

export interface TabOption<T extends string> {
  id: T
  label: string
  badge?: string | number
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
  rightSlot,
  children,
}: {
  tabs: Array<TabOption<T>>
  active: T
  onChange: (id: T) => void
  ariaLabel: string
  rightSlot?: ReactNode
  children: ReactNode
}) {
  const baseId = useId()
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (tabs.length === 0) return
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = tabs.length - 1
    if (nextIndex === null) return

    event.preventDefault()
    onChange(tabs[nextIndex].id)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 min-w-0">
        <div
          role="tablist"
          aria-label={ariaLabel}
          className="flex flex-wrap items-center gap-1.5 min-w-0"
        >
          {tabs.map((tab, index) => {
            const selected = tab.id === active
            return (
              <button
                key={tab.id}
                ref={el => { tabRefs.current[index] = el }}
                id={`${baseId}-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => onChange(tab.id)}
                onKeyDown={event => handleKeyDown(event, index)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                  selected
                    ? 'bg-[var(--accent-pill-bg)] text-[var(--accent-pill-fg)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="font-mono-num rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-bold text-[var(--text-primary)]">
                    {tab.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        {rightSlot && (
          <div className="flex flex-wrap items-center gap-2 ml-auto min-w-0 pr-0.5">
            {rightSlot}
          </div>
        )}
      </div>
      <div
        key={active}
        role="tabpanel"
        id={`${baseId}-panel-${active}`}
        aria-labelledby={`${baseId}-tab-${active}`}
        tabIndex={0}
        className="min-w-0 tab-panel-enter"
      >
        {children}
      </div>
    </div>
  )
}
