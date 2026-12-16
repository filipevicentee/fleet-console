import type { Notification } from './notificationTypes'

// Placeholder data for the Alerts page, until it reads from Fleet.
const now = Date.now()
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()
const H = 60
const D = 24 * H

export const sampleNotifications: Notification[] = [
  { id: 24, type: 'fix_did_not_help', host_name: 'LIS-PC-014', policy_name: 'Recovery key is stored in Fleet (C:)', script_name: 'BitLocker (built-in)', detail: 'ERROR: no TPM found on this device', created_at: ago(25), needs_attention: true, open: true },
  { id: 23, type: 'app_requested', host_name: 'LIS-PC-011', subject: 'Figma', detail: 'ana.silva@example.com: Reviewing the new booking page designs with marketing.', link: 'https://www.figma.com/downloads/', created_at: ago(45), needs_attention: true, open: true },
  { id: 22, type: 'recovery_key_shown', host_name: 'POR-PC-021', actor: 'it.admin@example.com', created_at: ago(90), needs_attention: false, open: false },
  { id: 21, type: 'app_install_failed', host_name: 'LIS-PC-007', subject: 'Slack', detail: 'The installer returned 1603', created_at: ago(140), needs_attention: true, open: true },
  { id: 20, type: 'policy_failed', host_name: 'MAD-MAC-003', policy_name: 'MDM is turned on', created_at: ago(5 * H), needs_attention: true, open: true },
  { id: 19, type: 'new_device', host_name: 'LIS-MAC-012', created_at: ago(7 * H), needs_attention: false, open: false },
  { id: 18, type: 'password_changed', host_name: 'FAR-PC-004', actor: 'it.admin@example.com', detail: 'Account "user", must change at next sign-in', created_at: ago(9 * H), needs_attention: false, open: false },
  { id: 17, type: 'app_requested', host_name: 'POR-MAC-002', subject: 'Zoom', detail: 'joao.costa@example.com: Calls with a partner who only uses Zoom.', link: 'https://zoom.us/download', created_at: ago(20 * H), needs_attention: true, open: true },
  { id: 16, type: 'check_not_answering', host_name: 'POR-PC-021', policy_name: 'BitLocker is on (C:)', created_at: ago(26 * H), needs_attention: true, open: true },
  { id: 15, type: 'lock_done', host_name: 'LIS-PC-003', created_at: ago(2 * D), needs_attention: false, open: false },
  { id: 14, type: 'lock_requested', host_name: 'LIS-PC-003', actor: 'it.admin@example.com', created_at: ago(2 * D + 10), needs_attention: false, open: false },
  { id: 13, type: 'script_failed', host_name: 'MAD-PC-002', script_name: 'restart-print-spooler.ps1', detail: 'Exit code 1: the service could not be found', created_at: ago(3 * D), needs_attention: true, open: false, closed_at: ago(2 * D), closed_by: 'it.admin@example.com' },
  { id: 12, type: 'policy_failed', host_name: 'LIS-PC-009', policy_name: 'BitLocker is on (C:)', created_at: ago(4 * D), needs_attention: true, open: false, closed_at: ago(4 * D - 50), closed_by: 'resolved' },
  { id: 11, type: 'erase_requested', host_name: 'FAR-PC-001', actor: 'it.admin@example.com', created_at: ago(6 * D), needs_attention: false, open: false },
  { id: 10, type: 'erase_started', host_name: 'FAR-PC-001', created_at: ago(6 * D - 3), needs_attention: false, open: false },
]

export type ScriptRun = {
  id: number
  host_name: string
  script_name: string
  source: 'policy' | 'system' | 'user' | 'device'
  policy_name?: string
  user_email?: string
  queued_at: string
  finished_at?: string
  exit_code: number | null // null while waiting, and for a canceled run
}

export const sampleRuns: ScriptRun[] = [
  { id: 9, host_name: 'LIS-PC-014', script_name: 'BitLocker (built-in)', source: 'policy', policy_name: 'Recovery key is stored in Fleet (C:)', queued_at: ago(35), finished_at: ago(33), exit_code: 1 },
  { id: 8, host_name: 'LIS-PC-011', script_name: 'Install app: Notion', source: 'device', user_email: 'ana.silva@example.com', queued_at: ago(70), exit_code: null },
  { id: 7, host_name: 'LIS-PC-007', script_name: 'Install app: Slack', source: 'user', user_email: 'it.admin@example.com', queued_at: ago(150), finished_at: ago(141), exit_code: 1603 },
  { id: 6, host_name: 'LIS-PC-009', script_name: 'BitLocker (built-in)', source: 'policy', policy_name: 'BitLocker is on (C:)', queued_at: ago(4 * D), finished_at: ago(4 * D - 2), exit_code: 0 },
  { id: 5, host_name: 'LIS-PC-009', script_name: 'Confirm recovery key (built-in)', source: 'system', queued_at: ago(4 * D - 2), finished_at: ago(4 * D - 1), exit_code: 0 },
  { id: 4, host_name: 'FAR-PC-004', script_name: 'Change password (built-in)', source: 'user', user_email: 'it.admin@example.com', queued_at: ago(9 * H), finished_at: ago(9 * H - 1), exit_code: 0 },
  { id: 3, host_name: 'LIS-PC-003', script_name: 'Lock device (built-in)', source: 'user', user_email: 'it.admin@example.com', queued_at: ago(2 * D + 10), finished_at: ago(2 * D + 9), exit_code: 0 },
  { id: 2, host_name: 'MAD-PC-002', script_name: 'restart-print-spooler.ps1', source: 'user', user_email: 'it.admin@example.com', queued_at: ago(3 * D), exit_code: null, finished_at: ago(3 * D - 30) },
]
