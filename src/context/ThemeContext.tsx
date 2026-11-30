import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

export type ThemeMode = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'uniclass_admin_theme'

interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (next: ThemeMode) => void
  toggleTheme: (event?: MouseEvent<HTMLButtonElement>) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light'
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return stored === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-theme', theme)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#06141B' : '#F4F6F6')
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme)
  const activeTransition = useRef<ViewTransition | null>(null)

  useLayoutEffect(() => {
    applyThemeToDom(theme)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [theme])

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next)
  }, [])

  const toggleTheme = useCallback((event?: MouseEvent<HTMLButtonElement>) => {
    const updateTheme = () => setThemeState(prev => (prev === 'dark' ? 'light' : 'dark'))
    const origin = event?.currentTarget
    if (!origin || !document.startViewTransition || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      updateTheme()
      return
    }

    const { left, top, width, height } = origin.getBoundingClientRect()
    const x = left + width / 2
    const y = top + height / 2
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    const root = document.documentElement

    activeTransition.current?.skipTransition()
    root.style.setProperty('--theme-origin-x', `${x}px`)
    root.style.setProperty('--theme-origin-y', `${y}px`)
    root.style.setProperty('--theme-reveal-radius', `${radius}px`)
    root.setAttribute('data-theme-transition', '')

    const transition = document.startViewTransition(() => flushSync(updateTheme))
    activeTransition.current = transition

    function clearTransition() {
      if (activeTransition.current !== transition) return
      activeTransition.current = null
      root.removeAttribute('data-theme-transition')
      root.style.removeProperty('--theme-origin-x')
      root.style.removeProperty('--theme-origin-y')
      root.style.removeProperty('--theme-reveal-radius')
    }

    void transition.ready.catch(() => {})
    void transition.finished.then(clearTransition, clearTransition)
  }, [])

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (context) return context
  return {
    theme: typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'
      ? 'dark'
      : 'light',
    setTheme: applyThemeToDom,
    toggleTheme: () => {
      const current = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'
        ? 'dark'
        : 'light'
      applyThemeToDom(current === 'dark' ? 'light' : 'dark')
    },
  }
}
