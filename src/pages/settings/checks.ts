import { FormError, type FormValues } from '../../utils/fields'

export function urlProblem(value: unknown, { httpsOnly = false, label = 'URL' } = {}): string | null {
  const v = String(value ?? '').trim()
  if (!v) return null
  try {
    const u = new URL(v)
    if (httpsOnly ? u.protocol !== 'https:' : !['http:', 'https:'].includes(u.protocol)) {
      return `Enter a ${label} starting with ${httpsOnly ? 'https://' : 'https:// or http://'}.`
    }
    return null
  } catch {
    return `Enter a valid ${label}.`
  }
}

// Runs each check on the form's values and throws once with everything that is wrong.
export function check(values: FormValues, checks: Record<string, (v: unknown, all: FormValues) => string | null>) {
  const problems: Record<string, string> = {}
  for (const [name, fn] of Object.entries(checks)) {
    const problem = fn(values[name], values)
    if (problem) problems[name] = problem
  }
  if (Object.keys(problems).length) throw new FormError('Check the fields marked in red.', problems)
}

// Fleet's rule for user passwords.
export function passwordProblem(value: unknown): string | null {
  const v = String(value ?? '')
  if (!v) return null
  if (v.length < 12) return 'Enter a password with at least 12 characters.'
  if (v.length > 48) return 'Enter a password with 48 characters or fewer.'
  if (!/\d/.test(v) || !/[^A-Za-z0-9]/.test(v)) return 'Enter a password with at least 1 number and 1 symbol.'
  return null
}

export function randomSecret(length = 32) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (b) => letters[b % letters.length]).join('')
}

export const ROLE_OPTIONS = [
  { value: 'observer', label: 'Observer' },
  { value: 'maintainer', label: 'Maintainer' },
  { value: 'admin', label: 'Admin' },
]
