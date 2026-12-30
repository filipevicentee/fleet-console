import type { ChecklistItem, Onboarding } from '../api/fleet'
import type { BadgeColor } from '../components/Badge'
import { formatDate } from './format'

// How far a device in onboarding is. The checklist only informs: nothing on it stands in the way of handing over.
export function progress({ checklist }: { checklist: ChecklistItem[] }) {
  const open = checklist.filter((i) => i.state !== 'done').map((i) => i.name)
  return { open, ready: !open.length, text: `${checklist.length - open.length} of ${checklist.length}` }
}

// The hand-over day comes as "2027-01-31", without a time: read as midnight here, not in London.
const midnight = (day: string) => new Date(`${day}T00:00`)
export const handOverDay = ({ due_on }: Pick<Onboarding, 'due_on'>) => (due_on ? formatDate(midnight(due_on)) : '')

export function handOverSoon({ due_on }: Pick<Onboarding, 'due_on'>): { label: string; color: BadgeColor } | null {
  if (!due_on) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const days = Math.round((midnight(due_on).getTime() - today.getTime()) / 86_400_000)
  if (days < 0) return { label: 'Late', color: 'red' }
  return days === 0 ? { label: 'Today', color: 'yellow' } : days === 1 ? { label: 'Tomorrow', color: 'yellow' } : null
}

// The next hand-over first, then those without a date.
export const byHandOver = (a: { onboarding?: Onboarding }, b: { onboarding?: Onboarding }) =>
  (a.onboarding?.due_on || '9999').localeCompare(b.onboarding?.due_on || '9999')

// The username is the part of the email before the @.
export const usernameFromEmail = (email?: string | null) => (email ?? '').split('@')[0].toLowerCase()

// Why Windows would not take a username. The server checks the same.
export function usernameProblem(name: string) {
  if (name.length > 20) return `Windows allows at most 20 characters, this has ${name.length}.`
  if (/["/\\[\]:;|=,+*?<>@]/.test(name)) return 'Windows does not allow these characters: " / \\ [ ] : ; | = , + * ? < > @'
  return name.endsWith('.') ? 'Windows does not allow a dot at the end.' : ''
}

// "ana.silva@example.com" is most likely Ana Silva.
export const nameFromEmail = (email?: string | null) =>
  (email ?? '')
    .split('@')[0]
    .split(/[._-]+/)
    .filter((part) => part && !/^\d+$/.test(part))
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
