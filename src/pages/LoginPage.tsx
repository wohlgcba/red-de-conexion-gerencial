import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, IdCard, MailCheck, Send } from 'lucide-react'
import { requireSupabase } from '../lib/supabase'

type View = 'login' | 'reset' | 'sent'

const RESEND_SECONDS = 60

function isInvalidCredentials(error: unknown): boolean {
  return error instanceof Error && /invalid login credentials/i.test(error.message)
}

function loginErrorMessage(error: unknown): string {
  const detail = error instanceof Error ? error.message : ''
  if (/invalid login credentials/i.test(detail)) {
    return 'El correo o la contraseña no coinciden. Si es tu primer ingreso, la contraseña es tu CUIT (11 números).'
  }
  if (/rate limit|too many|security purposes/i.test(detail)) {
    return 'Hiciste varios intentos seguidos. Esperá un minuto y volvé a probar.'
  }
  if (/failed to fetch|non ISO-8859-1/i.test(detail)) {
    return 'No se pudo conectar con el servicio de acceso. Intentá de nuevo en unos momentos.'
  }
  return detail || 'No se pudo iniciar sesión.'
}

// Un CUIT escrito con guiones, puntos o espacios se acepta igual: la contraseña inicial son los 11 dígitos.
function cuitDigits(value: string): string | null {
  const digits = value.replace(/[\s.-]/g, '')
  return digits !== value && /^\d{11}$/.test(digits) ? digits : null
}

export function LoginPage() {
  const expiredLink = (() => {
    const callback = new URLSearchParams(window.location.hash.slice(1))
    return callback.has('error') || callback.has('error_code')
  })()
  const [view, setView] = useState<View>(expiredLink ? 'reset' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(expiredLink ? 'El enlace venció o ya se usó. Pedí uno nuevo: llega en unos minutos.' : '')
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const lock = useRef(false)
  const normalizedEmail = email.trim().toLowerCase()

  useEffect(() => {
    if (!cooldown) return
    const timer = window.setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const go = (next: View) => { setView(next); setMessage(''); setNeedsEmailVerification(false) }

  const run = async (task: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setMessage('')
    try { await task() } finally { lock.current = false; setBusy(false) }
  }

  const signIn = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void run(async () => {
      setNeedsEmailVerification(false)
      try {
        const auth = requireSupabase().auth
        let result = await auth.signInWithPassword({ email: normalizedEmail, password })
        const digits = cuitDigits(password)
        if (result.error && isInvalidCredentials(result.error) && digits) result = await auth.signInWithPassword({ email: normalizedEmail, password: digits })
        if (result.error) throw result.error
      } catch (error) {
        const detail = error instanceof Error ? error.message : ''
        if (/email not confirmed|email_not_confirmed/i.test(detail)) {
          setNeedsEmailVerification(true)
          setMessage('Primero tenés que verificar tu correo. Pedí el enlace de confirmación y abrilo desde tu casilla.')
        } else setMessage(loginErrorMessage(error))
      }
    })
  }

  const sendReset = (event?: React.FormEvent<HTMLFormElement>) => {
    event?.preventDefault()
    if (cooldown) return
    void run(async () => {
      try {
        const { error } = await requireSupabase().auth.resetPasswordForEmail(normalizedEmail, { redirectTo: `${window.location.origin}/newsletters` })
        if (error) throw error
        setView('sent')
        setCooldown(RESEND_SECONDS)
      } catch (error) { setMessage(loginErrorMessage(error)) }
    })
  }

  const sendVerification = () => void run(async () => {
    try {
      const { error } = await requireSupabase().auth.resend({ type: 'signup', email: normalizedEmail, options: { emailRedirectTo: `${window.location.origin}/newsletters` } })
      if (error) throw error
      setMessage('Si tu cuenta está pendiente, vas a recibir un enlace de verificación.')
    } catch (error) { setMessage(loginErrorMessage(error)) }
  })

  return <div className="auth-screen">
    <div className="auth-card">
      <div className="auth-brand">Red Gerencial y Mandos Medios del GCBA</div>

      {view === 'login' && <>
        <h1>Ingresar</h1>
        <p>Consultá el directorio y compartí experiencias con la Red.</p>
        <form onSubmit={signIn}>
          <label>Correo electrónico
            <input type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" placeholder="nombre@organismo.gob.ar" />
          </label>
          <label>Contraseña
            <span className="password-field">
              <input type={showPassword ? 'text' : 'password'} required value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" />
              <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>
          <button type="button" className="auth-inline-link" onClick={() => go('reset')}>¿Olvidaste tu contraseña?</button>
          <p className="auth-hint"><IdCard size={18} aria-hidden="true" /><span><strong>¿Primer ingreso?</strong> Si ya estás en el Directorio, tu contraseña inicial es tu CUIT. Después vas a crear una propia.</span></p>
          <button className="btn btn-yellow" type="submit" disabled={busy}>{busy ? 'Ingresando...' : 'Ingresar'} <ArrowRight size={17} /></button>
        </form>
        {message && <p className="auth-message" role="status">{message}</p>}
        {message && isInvalidCredentialsMessage(message) && <button className="auth-link-button" type="button" onClick={() => go('reset')}>Recibir un enlace para crear una contraseña nueva</button>}
        {needsEmailVerification && <button className="auth-link-button" type="button" disabled={busy} onClick={sendVerification}>Enviar enlace de verificación</button>}
        <p className="auth-footer">¿Todavía no sos parte de la Red? <Link to="/solicitar-acceso">Solicitar ingreso</Link></p>
      </>}

      {view === 'reset' && <>
        <h1>Recuperar contraseña</h1>
        <p>Escribí tu correo y te mandamos un enlace para crear una contraseña nueva.</p>
        <form onSubmit={sendReset}>
          <label>Correo electrónico
            <input type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" placeholder="nombre@organismo.gob.ar" autoFocus />
          </label>
          <button className="btn btn-yellow" type="submit" disabled={busy || cooldown > 0}>{busy ? 'Enviando...' : cooldown ? `Podés reenviar en ${cooldown} s` : 'Enviar enlace'} <Send size={16} /></button>
        </form>
        {message && <p className="auth-message" role="status">{message}</p>}
        <button className="auth-link-button" type="button" onClick={() => go('login')}><ArrowLeft size={14} aria-hidden="true" /> Volver al ingreso</button>
      </>}

      {view === 'sent' && <>
        <div className="auth-sent" role="status">
          <MailCheck size={30} aria-hidden="true" />
          <h1>Revisá tu correo</h1>
          <p>Si <strong>{normalizedEmail}</strong> está registrado en la Red, te llega un enlace en unos minutos. Abrilo, elegí tu contraseña nueva y vas a entrar directamente.</p>
          <p>¿No lo ves? Revisá la carpeta de correo no deseado.</p>
        </div>
        <button className="btn btn-outline auth-signout" type="button" disabled={busy || cooldown > 0} onClick={() => sendReset()}>{cooldown ? `Podés reenviar en ${cooldown} s` : 'Reenviar enlace'}</button>
        {message && <p className="auth-message" role="status">{message}</p>}
        <button className="auth-link-button" type="button" onClick={() => go('login')}><ArrowLeft size={14} aria-hidden="true" /> Volver al ingreso</button>
      </>}
    </div>
  </div>
}

function isInvalidCredentialsMessage(message: string) {
  return message.startsWith('El correo o la contraseña no coinciden')
}
