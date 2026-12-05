import { useSyncExternalStore } from 'react'

export interface AdminSession {
  token: string
  user: { id: string; fullName: string; email: string; role: string }
}

let session: AdminSession | null = null
let sessionExpired = false
const listeners = new Set<() => void>()

export function getSession() {
  return session
}

export function hasSessionExpired() {
  return sessionExpired
}

export function setSession(next: AdminSession | null, reason?: 'expired') {
  sessionExpired = next === null && reason === 'expired'
  if (session === next) return
  session = next
  listeners.forEach(listener => listener())
}

export function subscribeSession(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useSession() {
  return useSyncExternalStore(subscribeSession, getSession)
}
