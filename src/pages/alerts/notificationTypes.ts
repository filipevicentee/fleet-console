// The kinds of notification our Fleet fork records (custom/Notifications on the server).
export const TYPE_LABELS = {
  policy_failed: 'Policy failed',
  fix_did_not_help: 'Fix did not help',
  script_failed: 'Script failed',
  check_not_answering: 'Check not answering',
  recovery_key_shown: 'Recovery key shown',
  new_device: 'New device added',
  password_changed: 'Password changed',
  password_shown: 'Password shown',
  erase_requested: 'Erase requested',
  erase_started: 'Erase started',
  erase_failed: 'Erase did not happen',
  erase_not_stopped: 'Erase could not be stopped',
  erase_unconfirmed: 'Erase not confirmed',
  erase_unclear: 'Erase answer unclear',
  erase_dismissed: 'Erase dismissed',
  lock_requested: 'Lock requested',
  lock_done: 'Device locked',
  lock_lifted: 'Device unlocked',
  lock_failed: 'Lock did not happen',
  lock_unclear: 'Lock answer unclear',
  lock_not_restarted: 'Locked, not restarted',
  lock_key_kept: 'Key not replaced',
  app_requested: 'App requested',
  app_install_failed: 'App install failed',
} as const

export type NotificationType = keyof typeof TYPE_LABELS

export const isNotificationType = (v: unknown): v is NotificationType => typeof v === 'string' && v in TYPE_LABELS

export type Notification = {
  id: number
  type: NotificationType
  host_name: string
  policy_name?: string
  script_name?: string
  actor?: string // who did it, for the record-only kinds
  subject?: string // the app, for App catalog entries
  detail?: string
  link?: string // what a person typed with a request: shown as text, never as a link
  created_at: string
  needs_attention: boolean
  open: boolean
  closed_at?: string
  closed_by?: string // "resolved" when it went away by itself, else who marked it done
}

export type Show = 'attention' | 'info' | 'closed' | 'all'

export const SHOW_OPTIONS: { value: Show; label: string }[] = [
  { value: 'attention', label: 'Needs attention' },
  { value: 'info', label: 'Information' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All' },
]

export function matchesShow(n: Notification, show: Show) {
  if (show === 'attention') return n.needs_attention && n.open
  if (show === 'info') return !n.needs_attention
  if (show === 'closed') return n.needs_attention && !n.open
  return true
}

// The sentence that says what happened, as plain text (for search and CSV).
export function sentence(n: Notification): string {
  const d = n.host_name
  const policy = n.policy_name ?? 'a policy'
  const who = n.actor ?? 'Someone'
  const app = n.subject ?? 'an app'
  switch (n.type) {
    case 'policy_failed': return `${d} fails ${policy}`
    case 'fix_did_not_help': return `${d} still fails ${policy} after ${n.script_name ?? 'the script'} ran`
    case 'script_failed': return `${n.script_name ?? 'A script'} failed on ${d}`
    case 'check_not_answering': return `${d} has given no answer for ${policy} for a day`
    case 'recovery_key_shown': return `${who} showed the recovery key of ${d}`
    case 'new_device': return `${d} was added`
    case 'password_changed': return `${who} changed the password of an account on ${d}`
    case 'password_shown': return `${who} showed the new password of an account on ${d}`
    case 'erase_requested': return `${who} asked for ${d} to be erased`
    case 'erase_started': return `${d} accepted the erase and is erasing itself`
    case 'erase_failed': return `${d} was not erased`
    case 'erase_not_stopped': return `${d} is erasing itself although the erase was canceled`
    case 'erase_unconfirmed': return `${d} picked up an erase and was set up again`
    case 'erase_unclear': return `${d} gave no clear answer to the erase`
    case 'erase_dismissed': return `${who} dismissed the erase of ${d}`
    case 'lock_requested': return `${who} asked for ${d} to be locked`
    case 'lock_done': return `${d} is locked`
    case 'lock_lifted': return `${d} was unlocked with its recovery key`
    case 'lock_failed': return `${d} was not locked`
    case 'lock_unclear': return `${d} gave no clear answer to the lock`
    case 'lock_not_restarted': return `${d} is locked but has not restarted yet`
    case 'lock_key_kept': return `The recovery key of ${d} was not replaced after the unlock`
    case 'app_requested': return `Someone at ${d} asked for ${app}`
    case 'app_install_failed': return `${app} could not be installed on ${d}`
  }
  // A kind a newer server knows and this page does not yet.
  return `${TYPE_LABELS[n.type] ?? n.type}: ${d}`
}
