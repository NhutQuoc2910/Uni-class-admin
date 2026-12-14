import { Check, ChevronDown } from 'lucide-react'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'

export interface SelectOption {
  value: string
  label: string
}

export function CustomSelect({
  label,
  value,
  options,
  placeholder,
  onChange,
  inline = false,
  disabled = false,
  className = '',
  menuAlign = 'left',
  required,
}: {
  label: string
  value: string | undefined
  options: SelectOption[]
  placeholder?: string
  onChange: (value: string) => void
  inline?: boolean
  disabled?: boolean
  className?: string
  menuAlign?: 'left' | 'right'
  required?: boolean
}) {
  const [menuHost, setMenuHost] = useState<HTMLElement | null>(null)
  const open = menuHost !== null
  const insideDialog = menuHost?.tagName === 'DIALOG'
  const usePopover = insideDialog && typeof menuHost.showPopover === 'function'
  const inlineMenu = insideDialog && !usePopover
  const [activeIndex, setActiveIndex] = useState(0)
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({})

  const labelId = useId()
  const triggerId = useId()
  const listboxId = useId()

  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLUListElement>(null)

  const matchingIndex = options.findIndex(option => option.value === value)
  const selectedIndex = Math.max(0, matchingIndex)
  const selectedLabel = matchingIndex < 0 && placeholder ? placeholder : options[selectedIndex]?.label

  useLayoutEffect(() => {
    if (!open || inlineMenu || !triggerRef.current) return

    const menu = menuRef.current
    if (usePopover && menu && !menu.matches(':popover-open')) menu.showPopover()

    const updatePosition = () => {
      const trigger = triggerRef.current
      if (!trigger) return
      const rect = trigger.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      const maxWidth = Math.min(320, viewportWidth - 16)
      const width = Math.min(Math.max(rect.width, 176), maxWidth)

      const preferredLeft = menuAlign === 'right' ? rect.right - width : rect.left
      const left = Math.max(8, Math.min(preferredLeft, viewportWidth - width - 8))

      const openUpward = viewportHeight - rect.bottom < 220 && rect.top > 220

      setMenuStyle({
        position: 'fixed',
        inset: 'auto',
        left,
        width,
        zIndex: 80,
        ...(openUpward
          ? { bottom: Math.max(8, viewportHeight - rect.top + 6) }
          : { top: Math.min(viewportHeight - 8, rect.bottom + 6) }),
      })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, inlineMenu, usePopover, menuAlign])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setMenuHost(null)
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  function openMenu(initialIndex = selectedIndex) {
    if (disabled || options.length === 0) return
    setActiveIndex(Math.max(0, Math.min(initialIndex, options.length - 1)))
    setMenuHost(triggerRef.current?.closest('dialog') ?? document.body)
  }

  function selectIndex(index: number) {
    const chosen = options[index]
    if (!chosen) return
    onChange(chosen.value)
    setMenuHost(null)
    triggerRef.current?.focus()
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled || options.length === 0) return

    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        openMenu(selectedIndex)
      }
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex(prev => (prev + 1) % options.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(prev => (prev - 1 + options.length) % options.length)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(options.length - 1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      selectIndex(activeIndex)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setMenuHost(null)
      triggerRef.current?.focus()
    } else if (event.key === 'Tab') {
      setMenuHost(null)
    }
  }

  const trigger = (
    <button
      ref={triggerRef}
      id={triggerId}
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-required={required}
      aria-controls={listboxId}
      aria-labelledby={labelId}
      aria-activedescendant={open && options[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined}
      disabled={disabled}
      className="custom-select-trigger"
      onClick={() => (open ? setMenuHost(null) : openMenu(selectedIndex))}
      onKeyDown={handleTriggerKeyDown}
    >
      <span className="truncate">{selectedLabel ?? '—'}</span>
      <ChevronDown size={15} className="custom-select-chevron" aria-hidden="true" />
    </button>
  )

  const menuContent = open && (
    <ul
      ref={menuRef}
      id={listboxId}
      role="listbox"
      aria-labelledby={labelId}
      className="custom-select-menu"
      style={inlineMenu ? undefined : menuStyle}
      popover={usePopover ? 'manual' : undefined}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value
        return (
          <li
            key={`${option.value}-${index}`}
            id={`${listboxId}-opt-${index}`}
            role="option"
            aria-selected={isSelected}
            data-active={index === activeIndex ? 'true' : 'false'}
            className="custom-select-option"
            onMouseEnter={() => setActiveIndex(index)}
            onMouseDown={event => {
              event.preventDefault()
              selectIndex(index)
            }}
          >
            <span className="truncate">{option.label}</span>
            {isSelected && <Check size={15} className="shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />}
          </li>
        )
      })}
    </ul>
  )
  // A modal dialog makes outside elements inert. Keep its listbox inside the dialog's top layer.
  const menu = menuHost && !inlineMenu ? createPortal(menuContent, menuHost) : menuContent

  if (inline) {
    return (
      <div className={`custom-select-inline ${className}`.trim()}>
        <label htmlFor={triggerId} id={labelId} className="custom-select-inline-label">
          {label}
        </label>
        {trigger}
        {menu}
      </div>
    )
  }

  return (
    <div className={`field custom-select-field ${className}`.trim()}>
      <label htmlFor={triggerId} id={labelId}>
        {label}
      </label>
      {trigger}
      {menu}
    </div>
  )
}
