import { GraduationCap } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { errorMessage } from '../services/api'
import { loginAdmin } from '../services/authService'
import { setSession, useSession } from '../services/session'

export function LoginPage() {
  const session = useSession()
  const location = useLocation()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  if (session) {
    const from = location.state?.from
    const destination = typeof from === 'string' && /^\/(?:classes(?:\/[\w-]+)?|users)$/.test(from) ? from : '/'
    return <Navigate to={destination} replace />
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError('')
    setPending(true)
    try {
      setSession(await loginAdmin(identifier, password))
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="login-layout">
      <div className="surface login-panel">
        <div className="brand login-brand">
          <span className="brand-mark"><GraduationCap size={21} aria-hidden="true" /></span>
          <span>Uni-Class</span>
        </div>
        <h1>Đăng nhập quản trị</h1>
        <form onSubmit={submit} className="login-form">
          <label className="field">Email
            <input type="email" value={identifier} onChange={e => setIdentifier(e.target.value)}
              autoComplete="username" required />
          </label>
          <label className="field">Mật khẩu
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              autoComplete="current-password" required />
          </label>
          {error && <p role="alert" className="error-text">{error}</p>}
          <button className="button primary" type="submit" disabled={pending}>
            {pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </main>
  )
}
