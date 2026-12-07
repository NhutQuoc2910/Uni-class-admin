import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { expect, it } from 'vitest'
import { useDetailParam } from './useDetailParam'

function HistoryProbe() {
  const [id, select] = useDetailParam('userId')
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  return <><output>{pathname + search}</output>
    <button onClick={() => select(id ? null : 'one')}>Toggle</button>
    <button onClick={() => navigate(-1)}>Back</button><button onClick={() => navigate(1)}>Forward</button></>
}

it('returns to the original table entry on close and restores the detail on Forward', () => {
  render(<MemoryRouter initialEntries={['/', '/users?q=test']}><HistoryProbe /></MemoryRouter>)
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  click('Toggle')
  expect(screen.getByText('/users?q=test&userId=one')).toBeInTheDocument()
  click('Toggle')
  expect(screen.getByText('/users?q=test')).toBeInTheDocument()
  click('Forward')
  expect(screen.getByText('/users?q=test&userId=one')).toBeInTheDocument()
  click('Back')
  click('Back')
  expect(screen.getByText('/')).toBeInTheDocument()
})
