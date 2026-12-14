import { useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import { errorMessage, isUncertainWrite, responseStatus } from '../../services/api'
import { getSession, type AdminSession } from '../../services/session'
import { ConfirmAction } from './ConfirmAction'

export function DeleteConfirmation({ title, children, remove, verify, onDeleted, onDismiss }: {
  title: string
  children: ReactNode
  remove: () => Promise<void>
  verify: () => Promise<unknown>
  onDeleted: () => void
  onDismiss: () => void
}) {
  const [needsVerification, setNeedsVerification] = useState(false)
  const [message, setMessage] = useState('')
  const operation = useMutation({
    mutationFn: async ({ checking }: { checking: boolean; session: AdminSession | null }) => {
      try {
        if (checking) {
          await verify()
          return false
        }
        await remove()
        return true
      } catch (error) {
        if (responseStatus(error) === 404) return true
        throw error
      }
    },
    onSuccess(deleted, { session }) {
      if (getSession() !== session) return
      if (deleted) onDeleted()
      else {
        setNeedsVerification(false)
        setMessage('Đối tượng vẫn còn. Bạn có thể thử xóa lại.')
      }
    },
    onError(error, { checking, session }) {
      if (getSession() !== session) return
      setNeedsVerification(checking || isUncertainWrite(error))
      setMessage(errorMessage(error))
    },
  })
  return <ConfirmAction title={title} confirmLabel="Xóa vĩnh viễn" error={message}
    uncertain={needsVerification} pending={operation.isPending} onDismiss={onDismiss}
    onConfirm={() => operation.mutate({ checking: false, session: getSession() })}
    onRefresh={() => operation.mutate({ checking: true, session: getSession() })}>
    {children}
  </ConfirmAction>
}
