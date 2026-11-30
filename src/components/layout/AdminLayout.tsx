import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar, SIDEBAR_STORAGE_KEY } from './Sidebar'
import { TopHeaderBar } from './TopHeaderBar'

function readSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'collapsed'
  } catch {
    return false
  }
}

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState<boolean>(readSidebarCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)

  function toggleCollapse() {
    setCollapsed(prev => {
      const next = !prev
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? 'collapsed' : 'expanded')
      } catch {
        // Ignore storage error
      }
      return next
    })
  }

  return (
    <div className={`admin-shell ${collapsed ? 'is-collapsed' : ''}`.trim()}>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="workspace">
        <TopHeaderBar onOpenMobile={() => setMobileOpen(true)} />
        <main className="workspace-content" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
