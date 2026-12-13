import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query'
import { isUncertainWrite } from '../../services/api'
import type { AdminClassDetail } from '../../services/classService'
import { getSession, type AdminSession } from '../../services/session'
import { refreshClassData } from './refreshClassData'

interface Attempt<Input> {
  input: Input
  sentSession: AdminSession | null
}

interface ClassWrite<Input> {
  mutationKey: string[]
  classId?: string
  send: (input: Input) => Promise<unknown>
  verify: (input: Input, signal: AbortSignal) => Promise<{
    verified: boolean
    notice: string
    detail?: AdminClassDetail | null
  }>
}

export function useClassWrite<Input>({ mutationKey, classId, send, verify }: ClassWrite<Input>) {
  const client = useQueryClient()
  const write = useMutation({
    mutationKey,
    retry: false,
    mutationFn: ({ input }: Attempt<Input>) => send(input),
    onSuccess: async (_result, { sentSession }) => {
      if (sentSession && getSession() === sentSession) await refreshClassData(client, classId)
    },
    onError: (error, attempt) => {
      if (attempt.sentSession && getSession() === attempt.sentSession && isUncertainWrite(error)) {
        const entry = client.getMutationCache().find({
          mutationKey,
          exact: true,
          predicate: candidate => candidate.state.variables === attempt,
        })
        // Keep unconfirmed writes through route changes until a later read verifies the effect.
        if (entry) entry.setOptions({ ...entry.options, gcTime: Infinity })
        void refreshClassData(client, classId, 'none')
      }
    },
  })
  const unresolved = useMutationState({
    filters: {
      mutationKey,
      exact: true,
      predicate: entry => {
        const attempt = entry.state.variables as Attempt<Input> | undefined
        return Boolean(attempt?.sentSession && attempt.sentSession === getSession() &&
          (entry.state.status === 'pending' || (entry.state.status === 'error' && isUncertainWrite(entry.state.error))))
      },
    },
    select: entry => ({ entry, pending: entry.state.status === 'pending', attempt: entry.state.variables as Attempt<Input> }),
  }).at(-1)
  const confirmResult = useMutation({
    mutationFn: (item: NonNullable<typeof unresolved>) => client.fetchQuery({
      queryKey: [...mutationKey, 'verify', item.entry.mutationId],
      queryFn: ({ signal }) => verify(item.attempt.input, signal),
      staleTime: 0,
      retry: false,
    }),
    onSuccess: async ({ detail, verified }, item) => {
      if (getSession() !== item.attempt.sentSession) return
      const detailId = detail?.id ?? classId
      if (detailId && detail !== undefined) {
        const queryKey = ['class', detailId]
        await client.cancelQueries({ queryKey, exact: true })
        if (getSession() !== item.attempt.sentSession) return
        if (detail) client.setQueryData(queryKey, detail)
        else client.removeQueries({ queryKey, exact: true })
      }
      if (!verified) return
      client.getMutationCache().remove(item.entry)
      write.reset()
      void refreshClassData(client)
    },
  })

  const pending = write.isPending || Boolean(unresolved?.pending)
  const uncertain = !pending && Boolean(unresolved)
  return {
    pending,
    uncertain,
    unresolvedInput: unresolved?.attempt.input,
    error: write.error,
    reset: write.reset,
    verifyPending: confirmResult.isPending,
    verifyError: confirmResult.error,
    verifyNotice: confirmResult.data?.verified === false ? confirmResult.data.notice : undefined,
    submit(input: Input, onSuccess: () => void, onError?: (error: unknown) => void) {
      const sentSession = getSession()
      if (!sentSession || pending || uncertain) return
      confirmResult.reset()
      write.mutate({ input, sentSession }, {
        onSuccess: () => { if (getSession() === sentSession) onSuccess() },
        onError: error => { if (getSession() === sentSession) onError?.(error) },
      })
    },
    recover(onResolved: (notice: string) => void) {
      if (!unresolved || unresolved.pending || confirmResult.isPending) return
      confirmResult.mutate(unresolved, {
        onSuccess: ({ notice, verified }, item) => {
          if (verified && getSession() === item.attempt.sentSession) onResolved(notice)
        },
      })
    },
  }
}
