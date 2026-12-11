// src/App.jsx (Phase 2 writes this ONCE)
import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { ROUTES } from './config/routes'
import { ProtectedRoute, ApprovedRoute, RoleRoute, HomeRedirect } from './components/routing/RouteGuards' // Phase 5
import LoadingScreen from './components/shared/LoadingScreen' // Phase 6
import PlaceholderPage from './components/shared/PlaceholderPage' // Phase 6
import ErrorBoundary from './components/shared/ErrorBoundary' // Phase 6

// Every page file that exists RIGHT NOW. A page that is not built yet is simply missing from this list,
// so the route shows <PlaceholderPage/> instead of breaking the build. No stub files are ever created.
const pageLoaders = import.meta.glob('./pages/**/*.jsx')

const COMPONENTS = Object.fromEntries(
  ROUTES.map((r) => {
    const loader = pageLoaders[`./pages/${r.page}.jsx`]
    const Page = loader ? lazy(loader) : () => <PlaceholderPage name={r.page} phase={r.phase} />
    return [r.path, Page]
  }),
)

function wrap(route, element) {
  if (route.access === 'public') return element
  let el = element
  if (route.roles) el = <RoleRoute role={route.roles}>{el}</RoleRoute>
  if (route.access === 'approved') el = <ApprovedRoute>{el}</ApprovedRoute>
  return <ProtectedRoute>{el}</ProtectedRoute>
}

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Toaster position="top-center" />
        <Suspense fallback={<LoadingScreen />}>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/home" element={<HomeRedirect />} />
            {ROUTES.map((r) => {
              const Page = COMPONENTS[r.path]
              return <Route key={r.path} path={r.path} element={wrap(r, <Page />)} />
            })}
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  )
}
// Providers (Theme, I18n, Auth, Company) are mounted in main.jsx, outside <App/>.
