import { useRef, useState } from 'react'
import { Check, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { requireSupabase } from '../../lib/supabase'
import { PASSWORD_MIN_LENGTH, PASSWORD_PATTERN, PASSWORD_REQUIREMENTS, passwordChecks, validPassword } from '../../utils/passwordPolicy'

function passwordErrorMessage(cause: unknown): string {
  const detail = cause instanceof Error ? cause.message : ''
  if (/same.*password|different from the old/i.test(detail)) return 'La contraseña nueva tiene que ser distinta de la anterior.'
  if (/weak|password should/i.test(detail)) return PASSWORD_REQUIREMENTS
  if (/session|jwt|expired/i.test(detail)) return 'El enlace venció. Volvé al ingreso y pedí uno nuevo.'
  if (/failed to fetch/i.test(detail)) return 'No se pudo conectar. Revisá tu conexión e intentá de nuevo.'
  return detail || 'No se pudo cambiar la contraseña.'
}

export function PasswordChangeForm({ firstAccess = false, recovery = false, onComplete }: { firstAccess?: boolean; recovery?: boolean; onComplete: () => Promise<void> | void }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const lock = useRef(false)
  const needsCurrentPassword = !firstAccess && !recovery
  const checks = passwordChecks(password)
  const mismatch = confirmation.length > 0 && confirmation !== password

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (lock.current) return
    if (!validPassword(password)) {
      setMessage(PASSWORD_REQUIREMENTS)
      return
    }
    if (password !== confirmation) { setMessage('Las contraseñas no coinciden.'); return }
    if (needsCurrentPassword && !currentPassword) { setMessage('Ingresá tu contraseña actual.'); return }
    if (needsCurrentPassword && password === currentPassword) { setMessage('La contraseña nueva debe ser diferente.'); return }
    lock.current = true
    setBusy(true)
    setMessage('')
    try {
      const { error } = await requireSupabase().auth.updateUser({
        password,
        ...(needsCurrentPassword ? { current_password: currentPassword } : {}),
      })
      if (error) throw error
      setCurrentPassword('')
      setPassword('')
      setConfirmation('')
      await onComplete()
      if (needsCurrentPassword) setMessage('Contraseña actualizada.')
    } catch (cause) {
      setMessage(passwordErrorMessage(cause))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return <form onSubmit={event => void submit(event)}>
    {needsCurrentPassword && <label>Contraseña actual
      <input type="password" required value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} autoComplete="current-password" />
    </label>}
    <label>Nueva contraseña
      <span className="password-field">
        <input type={visible ? 'text' : 'password'} required minLength={PASSWORD_MIN_LENGTH} pattern={PASSWORD_PATTERN} title={PASSWORD_REQUIREMENTS} value={password} onChange={event => setPassword(event.target.value)} autoComplete="new-password" autoFocus={!needsCurrentPassword} aria-describedby="password-checks" />
        <button type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={visible}>
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </span>
    </label>
    <ul className="password-checks" id="password-checks" aria-label="Requisitos de la contraseña">
      {checks.map(check => <li key={check.label} className={check.ok ? 'is-ok' : ''}>
        <Check size={14} aria-hidden="true" /> {check.label}<span className="sr-only">{check.ok ? ': cumplido' : ': pendiente'}</span>
      </li>)}
    </ul>
    <label>Repetí la contraseña
      <input type={visible ? 'text' : 'password'} required value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="new-password" aria-invalid={mismatch} />
    </label>
    {mismatch && <small className="password-mismatch" role="status">Todavía no coincide con la contraseña nueva.</small>}
    <button type="submit" className="btn btn-yellow" disabled={busy}><LockKeyhole size={16} /> {busy ? 'Guardando...' : needsCurrentPassword ? 'Cambiar contraseña' : 'Guardar y entrar'}</button>
    {message && <p className="auth-message" role="status">{message}</p>}
  </form>
}
