import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { setSession } from '../../services/session'
import { useClassWrite } from './useClassWrite'

const session = {
  token: 'local-session',
  user: { id: 'admin', email: 'admin@uniclass.app', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
}

afterEach(() => setSession(null))

function queryWrapper() {
  const client = new QueryClient()
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

it('chặn gửi lớp lần hai trong cùng lượt xử lý và sau khi mở lại màn hình', async () => {
  setSession(session)
  const wrapper = queryWrapper()
  let finish!: () => void
  const send = vi.fn(() => new Promise<void>(resolve => { finish = resolve }))
  const options = { mutationKey: ['test-class-write'], send, verify: async () => ({ notice: '' }) }

  const first = renderHook(() => useClassWrite<string>(options), { wrapper })
  act(() => {
    first.result.current.submit('first', vi.fn())
    first.result.current.submit('duplicate', vi.fn())
  })
  await waitFor(() => expect(send).toHaveBeenCalledExactlyOnceWith('first', expect.any(String)))
  first.unmount()

  const second = renderHook(() => useClassWrite<string>(options), { wrapper })
  expect(second.result.current.pending).toBe(true)
  act(() => second.result.current.submit('duplicate after remount', vi.fn()))
  expect(send).toHaveBeenCalledTimes(1)
  await act(async () => finish())
  await waitFor(() => expect(second.result.current.pending).toBe(false))
})


it('không gửi thao tác đã chờ bằng tài khoản đăng nhập sau', async () => {
  setSession(session)
  const send = vi.fn(async () => undefined)
  const onSuccess = vi.fn()
  const { result } = renderHook(() => useClassWrite<string>({
    mutationKey: ['test-class-write'], send, verify: async () => ({ notice: '' }),
  }), { wrapper: queryWrapper() })

  await act(async () => {
    result.current.submit('first', onSuccess)
    setSession({ ...session, token: 'next-session', user: { ...session.user, id: 'another-admin' } })
  })

  expect(send).not.toHaveBeenCalled()
  expect(onSuccess).not.toHaveBeenCalled()
})
