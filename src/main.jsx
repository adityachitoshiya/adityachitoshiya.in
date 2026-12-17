import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// /admin loads a separate chunk so visitors never download the editor.
const Admin = lazy(() => import('./admin/Admin.jsx'))
const path = window.location.pathname.replace(/\/+$/, '')
const isAdmin = path === '/admin'
// Work samples for clients: client.adityachitoshiya.in, or /client on the main site.
const ClientSite = lazy(() => import('./client/ClientSite.jsx'))
const isClient = !isAdmin && (window.location.hostname.startsWith('client.') || path === '/client')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdmin ? (
      <Suspense fallback={null}><Admin /></Suspense>
    ) : isClient ? (
      <Suspense fallback={null}><ClientSite /></Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
