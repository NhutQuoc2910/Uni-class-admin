import { useIsMutating, useMutation, useMutationState, useQueryClient, type Mutation } from '@tanstack/react-query'
import { isUncertainWrite } from '../../services/api'
import { cancelClassWrite } from '../../services/classService'
import { getSession, type AdminSession } from '../../services/session'
import { refreshClassData } from './refreshClassData'

interface Attempt<Input> {
  input: Input
  requestId: string
  sentSession: AdminSession
}

interface ClassWrite<Input> {
  mutationKey: string[]
  classId?: string
  send: (input: Input, requestId: string) => Promise<unknown>
  verify: (input: Input, signal: AbortSignal) => Promise<{ notice: string; confirmed?: boolean }>
  onVerified?: (input: Input, notice: string) => void
}

export const classFormWrite = {
  edit: 'class-update',
  addMember: 'class-add-member',
} as const

export function isUnresolvedClassWrite(entry: Mutation) {
  const attempt = entry.state.variables as Attempt<unknown> | undefined
  return Boolean(attempt && attempt.sentSession === getSession() &&
    (entry.state.status === 'pending' || (entry.state.status === 'error' && isUncertainWrite(entry.state.error))))
}

export function useClassWrite<Input>({ mutationKey, classId, send, verify, onVerified }: ClassWrite<Input>) {
  const client = useQueryClient()
  const cache = client.getMutationCache()
  const write = useMutation({
    mutationKey,
    retry: false,
    mutationFn: async ({ input, requestId, sentSession }: Attempt<Input>) => {
      if (getSession() === sentSession) await send(input, requestId)
    },
    onSuccess: async (_result, { sentSession }) => {
      if (getSession() === sentSession) await refreshClassData(client, classId)
    },
    onError: (error, attempt) => {
      if (getSession() === attempt.sentSession && isUncertainWrite(error)) {
        const entry = cache.find({
          mutationKey,
          exact: true,
          predicate: candidate => candidate.state.variables === attempt,
        })
        // Keep the request ID through route changes until the server reports a terminal outcome.
        if (entry) entry.setOptions({ ...entry.options, gcTime: Infinity })
        void refreshClassData(client, classId, 'none')
      }
    },
  })
  const attemptFilter = {
    mutationKey,
    exact: true,
    predicate: isUnresolvedClassWrite,
  }
  const unresolved = useMutationState({
    filters: attemptFilter,
    select: entry => ({ entry, pending: entry.state.status === 'pending', attempt: entry.state.variables as Attempt<Input> }),
  }).at(-1)

  type Recovery = NonNullable<typeof unresolved> & { action: 'verify' | 'cancel' }
  const recoveryKey = [...mutationKey, 'recovery']
  const recoveryFilter = { mutationKey: recoveryKey, exact: true }
  const recoveryPending = useIsMutating(recoveryFilter) > 0
  const recovery = useMutation<
    { status: Awaited<ReturnType<typeof cancelClassWrite>> } | { notice: string; confirmed?: boolean } | undefined,
    Error,
    Recovery
  >({
    mutationKey: recoveryKey,
    retry: false,
    mutationFn: async ({ action, attempt, entry }: Recovery) => {
      if (getSession() !== attempt.sentSession) return
      if (action === 'cancel') {
        const status = await cancelClassWrite(attempt.requestId)
        if (getSession() === attempt.sentSession) {
          cache.remove(entry)
          write.reset()
          void refreshClassData(client, classId)
        }
        return { status }
      }

      const result = await client.fetchQuery({
        queryKey: [...mutationKey, 'verify', entry.mutationId],
        queryFn: ({ signal }) => verify(attempt.input, signal),
        staleTime: 0,
        retry: false,
      })
      if (getSession() !== attempt.sentSession) return
      if (result.confirmed) {
        cache.remove(entry)
        write.reset()
        void refreshClassData(client, classId)
        return result
      }
      if (classId) {
        void client.invalidateQueries({ queryKey: ['class', classId], exact: true }, { cancelRefetch: false })
      }
      return result
    },
  })

  function canRecover(item: typeof unresolved): item is NonNullable<typeof unresolved> {
    return Boolean(item && !item.pending && item.attempt.sentSession === getSession()
      && cache.getAll().includes(item.entry)
      && client.isMutating(recoveryFilter) === 0)
  }

  const pending = write.isPending || Boolean(unresolved?.pending)
  const uncertain = !pending && Boolean(unresolved)
  return {
    pending,
    uncertain,
    unresolvedInput: unresolved?.attempt.input,
    error: write.error,
    reset: write.reset,
    recoveryPending,
    recoveryError: recovery.error,
    recoveryNotice: recovery.data && 'notice' in recovery.data ? recovery.data.notice : undefined,
    submit(input: Input, onSuccess: () => void, onError?: (error: unknown) => void) {
      const sentSession = getSession()
      if (!sentSession || cache.find(attemptFilter) || client.isMutating(recoveryFilter)) return
      recovery.reset()
      write.mutate({ input, requestId: crypto.randomUUID(), sentSession }, {
        onSuccess: () => { if (getSession() === sentSession) onSuccess() },
        onError: error => { if (getSession() === sentSession) onError?.(error) },
      })
    },
    recover() {
      if (canRecover(unresolved)) recovery.mutate({ ...unresolved, action: 'verify' }, {
        onSuccess: (result, { attempt }) => {
          if (result && 'confirmed' in result && result.confirmed && getSession() === attempt.sentSession) {
            onVerified?.(attempt.input, result.notice)
          }
        },
      })
    },
    cancel(onResolved: (status: Awaited<ReturnType<typeof cancelClassWrite>>) => void) {
      if (!canRecover(unresolved)) return
      recovery.mutate({ ...unresolved, action: 'cancel' }, {
        onSuccess: (result, { attempt }) => {
          if (result && 'status' in result && getSession() === attempt.sentSession) onResolved(result.status)
        },
      })
    },
  }
}
