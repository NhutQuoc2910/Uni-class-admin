import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { CustomSelect } from './CustomSelect'

function ControlledSelect({
  inline = false,
  onSelectSpy,
}: {
  inline?: boolean
  onSelectSpy?: (value: string) => void
}) {
  const [value, setValue] = useState('')
  return (
    <div>
      <button type="button">Bên ngoài</button>
      <CustomSelect
        label="Học kỳ"
        value={value}
        inline={inline}
        options={[
          { value: '', label: 'Tất cả học kỳ' },
          { value: 'HK1', label: 'Học kỳ 1' },
          { value: 'HK2', label: 'Học kỳ 2' },
        ]}
        onChange={next => {
          setValue(next)
          onSelectSpy?.(next)
        }}
      />
    </div>
  )
}

describe('CustomSelect', () => {
  it('mở menu khi bấm, chọn mục và cập nhật ARIA đúng chuẩn combobox/listbox', async () => {
    const actor = userEvent.setup()
    const onSelectSpy = vi.fn()
    render(<ControlledSelect onSelectSpy={onSelectSpy} />)

    const trigger = screen.getByRole('combobox', { name: 'Học kỳ' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveTextContent('Tất cả học kỳ')

    await actor.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const listbox = screen.getByRole('listbox', { name: 'Học kỳ' })
    expect(listbox).toBeInTheDocument()

    const opt1 = screen.getByRole('option', { name: 'Học kỳ 1' })
    await actor.click(opt1)

    expect(onSelectSpy).toHaveBeenCalledWith('HK1')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveTextContent('Học kỳ 1')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('hỗ trợ điều hướng bàn phím ArrowDown, ArrowUp, End, Home, Enter và Escape', async () => {
    const actor = userEvent.setup()
    const onSelectSpy = vi.fn()
    render(<ControlledSelect inline onSelectSpy={onSelectSpy} />)

    const trigger = screen.getByRole('combobox', { name: 'Học kỳ' })
    trigger.focus()

    await actor.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await actor.keyboard('{End}')
    const opt2 = screen.getByRole('option', { name: 'Học kỳ 2' })
    expect(opt2).toHaveAttribute('data-active', 'true')

    await actor.keyboard('{Home}')
    expect(screen.getByRole('option', { name: 'Tất cả học kỳ' })).toHaveAttribute('data-active', 'true')

    await actor.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(onSelectSpy).toHaveBeenLastCalledWith('HK2')
    expect(trigger).toHaveFocus()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    await actor.keyboard('{ArrowUp}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await actor.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('đóng menu khi bấm ra ngoài', async () => {
    const actor = userEvent.setup()
    render(<ControlledSelect />)

    const trigger = screen.getByRole('combobox', { name: 'Học kỳ' })
    await actor.click(trigger)
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await actor.click(screen.getByRole('button', { name: 'Bên ngoài' }))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
