import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { RefreshCw, TriangleAlert } from 'lucide-react'
import './error-boundary.css'

type Props = { children: ReactNode; resetKey?: string }
type State = { error: Error | null; resetKey?: string }

// Después de un despliegue, los fragmentos cargados con lazy() de la versión anterior dejan de existir.
const isStaleBundle = (error: Error) => /dynamically imported module|Importing a module script failed|Loading chunk|Failed to fetch/i.test(error.message)

/**
 * Evita que un error de renderizado deje la pantalla en blanco.
 * Se reinicia al cambiar `resetKey` (por ejemplo, al navegar a otra ruta).
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error al mostrar la pantalla.', error, info.componentStack)
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const stale = isStaleBundle(error)
    return <section className="surface error-boundary" role="alert">
      <span aria-hidden="true"><TriangleAlert size={30} /></span>
      <h1>{stale ? 'Hay una versión nueva de la Red' : 'Algo salió mal al mostrar esta pantalla'}</h1>
      <p>{stale
        ? 'Recargá la página para continuar con la versión actualizada.'
        : 'Podés reintentar o volver al Portal. Si el problema continúa, avisá a la administración de la Red.'}</p>
      <div>
        {!stale && <button type="button" className="btn btn-primary" onClick={() => this.setState({ error: null })}><RefreshCw size={16} /> Reintentar</button>}
        <button type="button" className={`btn ${stale ? 'btn-primary' : 'btn-outline'}`} onClick={() => window.location.reload()}>Recargar página</button>
        <a className="btn btn-outline" href="/portal">Ir al Portal</a>
      </div>
    </section>
  }
}
