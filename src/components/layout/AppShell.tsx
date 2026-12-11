import { useLayoutEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { InfoFooter } from '../common/UI'
import { useCatalog } from '../../app/useCatalog'
import { HeaderUserArea } from './HeaderUserArea'
import { EmailComposer } from '../common/EmailComposer'
import { ErrorBoundary } from '../common/ErrorBoundary'
import './header.css'

const links = [
  ['/directorio', 'Directorio'],
  ['/portal', 'Portal'],
]

export function AppShell() {
  const { isAdmin } = useCatalog()
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  // BrowserRouter no restablece el scroll: al abrir una página nueva se empieza desde arriba.
  // Con Atrás/Adelante (POP) se conserva la posición que restaura el navegador.
  useLayoutEffect(() => {
    if (navigationType !== 'POP' && !hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash, navigationType])
  // La entrada animada se repite al cambiar de sección, no al filtrar dentro de la misma.
  const section = pathname.split('/')[1] ?? ''
  return (
    <>
      <EmailComposer />
      <div className="app-shell">
        <header className="app-header">
          <img
            className="header-network-logo"
            src="/assets/logo-red-gerencial-blanco.png"
            alt=""
            width={2497}
            height={1085}
          />
          <div className="header-title">Red Gerencial y Mandos Medios del GCBA</div>
          <HeaderUserArea />
        </header>
        <nav className="main-navigation" aria-label="Navegación principal">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}>
              {label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/administracion" className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}>
              Administración
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/metricas" className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}>
              Métricas
            </NavLink>
          )}
        </nav>
        <main>
          <div className="route-enter" key={section}>
            <ErrorBoundary resetKey={pathname}>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
        <InfoFooter>
          La Red Gerencial y Mandos Medios del GCBA reúne personas, proyectos y aprendizajes para fortalecer la gestión
          pública.
        </InfoFooter>
      </div>
    </>
  )
}
