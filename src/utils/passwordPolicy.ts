export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_PATTERN = '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}'
export const PASSWORD_REQUIREMENTS = 'Al menos 8 caracteres, con una mayúscula, una minúscula y un número.'

// Keep identical to Supabase's lower_upper_letters_digits character sets.
export function validPassword(password: string): boolean {
  return password.length >= PASSWORD_MIN_LENGTH && /[a-z]/.test(password) && /[A-Z]/.test(password) && /[0-9]/.test(password)
}

// Requisitos que el formulario marca mientras la persona escribe.
export function passwordChecks(password: string): { label: string; ok: boolean }[] {
  return [
    { label: `${PASSWORD_MIN_LENGTH} caracteres o más`, ok: password.length >= PASSWORD_MIN_LENGTH },
    { label: 'Una mayúscula', ok: /[A-Z]/.test(password) },
    { label: 'Una minúscula', ok: /[a-z]/.test(password) },
    { label: 'Un número', ok: /[0-9]/.test(password) },
  ]
}
