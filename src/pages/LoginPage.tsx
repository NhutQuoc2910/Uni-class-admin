import { Eye, EyeOff, GraduationCap, Moon, ShieldCheck, Sun } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { errorMessage } from '../services/api'
import { loginAdmin } from '../services/authService'
import { hasSessionExpired, setSession, useSession } from '../services/session'

const ALLOWED_REDIRECT_PATH = /^\/(?:classes(?:\/[\w-]+)?|users|academic-units|audit-events|semesters|attendance|academics)?$/

function resolveSafeRedirect(from: unknown): string {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.includes('\\')) {
    return '/'
  }
  for (let i = 0; i < from.length; i++) {
    const code = from.charCodeAt(i)
    if (code < 0x20 || code === 0x7f) {
      return '/'
    }
  }
  try {
    const parsed = new URL(from, 'http://uniclass.local')
    if (parsed.origin !== 'http://uniclass.local' || !ALLOWED_REDIRECT_PATH.test(parsed.pathname)) {
      return '/'
    }
    return parsed.pathname + parsed.search
  } catch {
    return '/'
  }
}

export function LoginPage() {
  const session = useSession()
  const location = useLocation()
  const { theme, toggleTheme } = useTheme()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(() => hasSessionExpired()
    ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
    : '')

  if (session) {
    const destination = resolveSafeRedirect(location.state?.from)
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

  const isDark = theme === 'dark'

  return (
    <main className="login-layout">
      <div className="login-theme-corner">
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label="Giao diện Midnight Dark"
          className="theme-switch"
          onClick={toggleTheme}
        >
          <span className="theme-switch-thumb">
            {isDark ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
          </span>
          <span className="text-xs font-bold pr-1.5">{isDark ? 'Midnight' : 'Nordic'}</span>
        </button>
      </div>

      <div className="bento-card login-panel">
        <div className="login-hero">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="brand-mark">
                <GraduationCap size={21} aria-hidden="true" />
              </span>
              <span className="text-lg font-extrabold tracking-tight">UniClass</span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#C5BAC4] px-2.5 py-1 text-[11px] font-bold text-[#06141B]">
              <ShieldCheck size={12} aria-hidden="true" />
              Admin Portal
            </span>
          </div>
          <p className="login-tagline">Hệ thống quản lý lớp học &amp; <span className="whitespace-nowrap">điểm danh</span></p>
        </div>

        <div className="login-body">
          <h1>Đăng nhập quản trị viên</h1>

          <form onSubmit={submit} className="login-form">
            <label className="field">
              Email
              <input
                type="email"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                placeholder="admin@uniclass.app"
                autoComplete="username"
                required
              />
            </label>

            <label className="field">
              Mật khẩu
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu quản trị"
                  autoComplete="current-password"
                  className="w-full pr-10"
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-2.5 grid place-items-center rounded-md p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </label>

            {error && <p role="alert" className="error-text">{error}</p>}

            <button className="button primary w-full" type="submit" disabled={pending}>
              {pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}
