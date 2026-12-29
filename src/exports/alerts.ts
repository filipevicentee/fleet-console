import { sentence, severityOf, SEVERITY_BADGE, TYPE_LABELS, type Notification } from '../pages/alerts/notificationTypes'
import { csv, csvTime, type CsvColumn } from '../utils/csv'

const RESOLVED = 'resolved' // our server's word for an entry that closed by itself

function status(n: Notification) {
  if (!n.needs_attention) return 'For information'
  if (n.open) return 'Open'
  return n.closed_by === RESOLVED ? 'Resolved by itself' : 'Marked as done'
}

const columns: CsvColumn<Notification>[] = [
  ['When', (n) => csvTime(n.created_at)],
  ['Severity', (n) => SEVERITY_BADGE[severityOf(n.type)].label],
  ['Type', (n) => TYPE_LABELS[n.type] ?? n.type],
  ['Device', (n) => n.host_name],
  ['What happened', sentence],
  // Some sentences are the detail already.
  ['Details', (n) => (n.detail && !sentence(n).includes(n.detail) ? n.detail : '')],
  ['Policy', (n) => n.policy_name],
  ['Script', (n) => n.script_name],
  ['App', (n) => n.subject],
  ['Web address', (n) => n.link],
  ['Person', (n) => n.actor], // who did it or asked for it
  ['Status', status],
  ['Closed by', (n) => (n.closed_by === RESOLVED ? '' : n.closed_by)],
  ['Closed', (n) => csvTime(n.closed_at)],
]

export const notificationsCsv = (list: Notification[]) => csv(columns, list)
