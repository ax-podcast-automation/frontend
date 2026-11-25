import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout'
import { HomePage } from '../features/home/pages/HomePage'
import { AddSourcesPage } from '../features/podcast/pages/AddSourcesPage'
import { OrderSourcesPage } from '../features/podcast/pages/OrderSourcesPage'
import { GenerationPage } from '../features/podcast/pages/GenerationPage'
import { CreationProvider } from '../features/podcast/state/CreationProvider'
import { GenerationResultPage } from '../features/podcast/pages/GenerationResultPage'

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      {
        id: 'podcast-creation',
        path: 'podcasts/new',
        element: <CreationProvider><Outlet /></CreationProvider>,
        children: [
          { index: true, element: <AddSourcesPage /> },
          { path: 'order', element: <OrderSourcesPage /> },
          { path: 'generate', element: <GenerationPage /> },
          { path: 'result', element: <GenerationResultPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
