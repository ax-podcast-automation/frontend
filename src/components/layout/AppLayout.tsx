import { useEffect } from 'react'
import { Outlet, useMatches } from 'react-router-dom'
import { generationService } from '../../features/podcast/services/generationService'
import { clearDraft } from '../../features/podcast/state/draftStorage'
import { Sidebar } from './Sidebar'

export function AppLayout() {
  const isCreating = useMatches().some(({ id }) => id === 'podcast-creation')

  useEffect(() => {
    if (isCreating) return
    generationService.reset()
    void clearDraft().catch(() => { /* The creation state in memory is already unmounted. */ })
  }, [isCreating])
  return (
    <div className="app-layout">
      <a className="skip-link" href="#main-content">본문으로 이동</a>
      <Sidebar />
      <main id="main-content" className="main-content">
        <Outlet />
      </main>
    </div>
  )
}
