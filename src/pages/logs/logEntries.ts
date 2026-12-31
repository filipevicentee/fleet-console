import { platformLabel, type LogEntry } from '../../api/fleet'
import { handOverDay } from '../../utils/onboarding'
import { TYPE_LABELS } from '../alerts/notificationTypes'

// Fleet's activity feed in plain words. Our fork writes its own actions to the same feed (custom_logs.go on the server).

export const AREAS = {
  signin: 'Sign-ins',
  devices: 'Devices',
  scripts: 'Scripts',
  policies: 'Policies',
  reports: 'Reports',
  groups: 'Groups',
  apps: 'Apps',
  keys: 'Passwords and keys',
  lock: 'Lock and erase',
  alerts: 'Alerts',
  users: 'Users',
  settings: 'Settings',
  other: 'Everything else',
} as const
type Area = keyof typeof AREAS
type Details = Record<string, unknown>

const text = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => text(x) || text((x as Details | null)?.name)).filter(Boolean) : [])
const quoted = (v: unknown, none: string) => (text(v) ? `"${text(v)}"` : none)
const named = (before: string, key: string, none: string) => (d: Details) => `${before} ${quoted(d[key], none)}`
const said = (s: string) => () => s
const app = (before: string, after = '') => (d: Details) => `${before} ${quoted(d.app_name, 'an app')}${d.platform ? ` (${platformLabel(text(d.platform))})` : ''}${after}`
// Our server names its own scripts here too: a run without a name was of one that is not saved.
const script = (d: Details) => quoted(d.script_name, 'a one-time script')
const ON_FAILURE: Record<string, string> = { check: 'check only', notify: 'notify', script: 'run a script' }

// The server adds what became of a session when the entry is listed.
const ASSIST_NOT_STARTED: Record<string, string> = {
  declined: 'the person declined',
  failed: 'the device could not share its screen',
  expired: 'nobody answered',
  withdrawn: 'withdrawn before an answer',
}
const assistOutcome = (d: Details) => {
  if (d.status === 'live') return ': still open'
  if (!d.started) return ASSIST_NOT_STARTED[text(d.end_reason)] ? `: ${ASSIST_NOT_STARTED[text(d.end_reason)]}` : ''
  const minutes = Math.round(Number(d.seconds) / 60)
  return `: ${d.mode === 'direct' ? '' : 'accepted, '}${minutes < 1 ? 'less than a minute' : minutes === 1 ? '1 minute' : `${minutes} minutes`}`
}

const KINDS: Record<string, [Area, (d: Details) => string]> = {
  user_logged_in: ['signin', said('Signed in')],
  user_failed_login: ['signin', (d) => `Failed to sign in as ${text(d.email) || 'someone'}`],
  user_mfa_requested: ['signin', (d) => `Second sign-in step asked for ${text(d.email)}`],

  fleet_enrolled: ['devices', said('The device enrolled in Fleet')],
  host_enrollment_rejected: ['devices', said('Fleet refused to enroll the device')],
  mdm_enrolled: ['devices', said('The device turned MDM on')],
  mdm_unenrolled: ['devices', said('MDM was turned off on the device')],
  deleted_host: ['devices', (d) => (d.triggered_by === 'expiration' ? 'Deleted the device: it had stopped checking in' : 'Deleted the device from Fleet')],
  retrieved_host_my_device_url: ['devices', said("Opened the device's own page")],
  renamed_device: ['devices', (d) => `Renamed the device from ${quoted(d.old_name, 'no name')} to ${quoted(d.new_name, 'no name')}`],
  set_device_user: ['devices', (d) => `Set "Used by" to ${text(d.email)}`],
  removed_device_user: ['devices', said('Removed the "Used by" email')],
  requested_device_restart: ['devices', said('Asked the device to restart')],
  requested_device_shutdown: ['devices', said('Asked the device to shut down')],
  handed_over_device: ['devices', (d) => `Handed the device over${list(d.open).length ? `. Still open: ${list(d.open).join(', ')}` : d.items ? ', with everything done' : ''}${text(d.new_password) ? `. New password asked for at the next sign-in of ${quoted(d.new_password, '')}` : ''}`],
  took_back_device_hand_over: ['devices', said('Undid the hand-over of the device')],
  set_device_hand_over_date: ['devices', (d) => (text(d.date) ? `Set the hand-over date to ${handOverDay({ due_on: text(d.date) })}` : 'Removed the hand-over date')],
  requested_account_name_change: ['devices', (d) => `Asked for the account ${quoted(d.account, '')} to be ${text(d.new_account) ? `called ${quoted(d.new_account, '')} and ` : ''}shown as ${quoted(d.shown_as, '')}`],
  requested_remote_assist: ['devices', (d) => `${d.mode === 'direct' ? "Asked to connect directly to the device" : "Asked to help on the device"}${assistOutcome(d)}`],
  paused_agent_protection: ['devices', said('Paused agent protection on the device')],
  resumed_agent_protection: ['devices', said('Turned agent protection back on for the device')],

  ran_script: ['scripts', (d) => `Ran ${script(d)}${d.policy_name ? ` for the policy "${text(d.policy_name)}"` : ''}`],
  canceled_run_script: ['scripts', (d) => `Canceled ${quoted(d.script_name, d.started ? 'a one-time script' : 'a built-in script')} before it ran`],
  requested_script_run: ['scripts', (d) => `Asked the device to run ${script(d)}${d.policy_name ? ` for the policy "${text(d.policy_name)}"` : ''}`], // made by the console (withAskedRuns)
  ran_script_batch: ['scripts', (d) => `Ran ${script(d)} on ${Number(d.host_count) === 1 ? '1 device' : `${text(d.host_count)} devices`}`],
  scheduled_script_batch: ['scripts', (d) => `Planned ${script(d)} for ${Number(d.host_count) === 1 ? '1 device' : `${text(d.host_count)} devices`}`],
  canceled_script_batch: ['scripts', (d) => `Canceled ${script(d)} on the devices still waiting for it`],
  added_script: ['scripts', named('Added the script', 'script_name', '')],
  updated_script: ['scripts', named('Changed the script', 'script_name', '')],
  edited_script: ['scripts', said('Changed the scripts')],
  deleted_script: ['scripts', named('Deleted the script', 'script_name', '')],
  enabled_automatic_script_runs: ['scripts', said('Turned automatic script runs on')],
  disabled_automatic_script_runs: ['scripts', said('Turned automatic script runs off')],

  created_policy: ['policies', named('Added the policy', 'policy_name', '')],
  edited_policy: ['policies', named('Changed the policy', 'policy_name', '')],
  deleted_policy: ['policies', named('Deleted the policy', 'policy_name', '')],
  reset_policy: ['policies', named('Cleared the results of the policy', 'policy_name', '')],
  applied_spec_policy: ['policies', (d) => `Saved ${list(d.policies).map((p) => `"${p}"`).join(', ') || 'policies'} from a file or the API`],
  edited_policy_automation: ['policies', (d) => `Set "On failure" of the policy ${quoted(d.policy_name, '')} to ${ON_FAILURE[text(d.action)] ?? text(d.action)}${d.paused ? ', paused' : ''}`],
  enabled_builtin_policies: ['policies', named('Turned on the built-in policies', 'set_name', '')],
  disabled_builtin_policies: ['policies', named('Turned off the built-in policies', 'set_name', '')],

  live_query: ['reports', (d) => {
    const n = Number(d.targets_count) || 0
    return `Asked ${n === 1 ? '1 device' : `${n} devices`} ${text(d.report_name ?? d.query_name) ? `for the report "${text(d.report_name ?? d.query_name)}"` : 'a question'}`
  }],
  created_saved_query: ['reports', (d) => `Added the report ${quoted(d.report_name ?? d.query_name, '')}`],
  edited_saved_query: ['reports', (d) => `Changed the report ${quoted(d.report_name ?? d.query_name, '')}`],
  deleted_saved_query: ['reports', (d) => `Deleted the report ${quoted(d.report_name ?? d.query_name, '')}`],
  deleted_multiple_saved_query: ['reports', said('Deleted several reports')],
  applied_spec_saved_query: ['reports', said('Saved reports from a file or the API')],

  created_device_group: ['groups', named('Added the group', 'group_name', '')],
  edited_device_group: ['groups', (d) => (d.old_name && d.old_name !== d.group_name ? `Renamed the group "${text(d.old_name)}" to "${text(d.group_name)}"` : `Changed the group ${quoted(d.group_name, '')}`)],
  deleted_device_group: ['groups', named('Deleted the group', 'group_name', '')],
  edited_device_group_policies: ['groups', (d) => {
    const parts = [list(d.added).length && `added ${list(d.added).map((p) => `"${p}"`).join(', ')}`, list(d.removed).length && `removed ${list(d.removed).map((p) => `"${p}"`).join(', ')}`].filter(Boolean)
    return `Changed the policies of the group ${quoted(d.group_name, '')}${parts.length ? `: ${parts.join('; ')}` : ''}`
  }],
  edited_policy_groups: ['groups', (d) => `Set the devices of the policy ${quoted(d.policy_name, '')} to: ${list(d.groups).join(', ') || 'Every device'}`],
  linked_device_group_enroll_secret: ['groups', named('Linked an enroll secret to the group', 'group_name', '')],
  unlinked_device_group_enroll_secret: ['groups', named('Unlinked the enroll secret of the group', 'group_name', '')],
  moved_device_to_group: ['groups', (d) => `Put ${list(d.host_names).length > 1 ? `${list(d.host_names).length} devices` : 'the device'} in the group ${quoted(d.group_name, '')}`],
  removed_device_from_group: ['groups', (d) => `Took the device out of the group ${quoted(d.group_name, '')}`],
  created_label: ['groups', named('Added the label', 'label_name', '')],
  edited_label: ['groups', named('Changed the label', 'label_name', '')],
  deleted_label: ['groups', named('Deleted the label', 'label_name', '')],

  added_catalog_app: ['apps', app('Added', ' to the App Catalog')],
  edited_catalog_app: ['apps', (d) => `${app('Changed')(d)}${list(d.changed).length ? `: ${list(d.changed).join(', ')}` : ''}`],
  replaced_catalog_app_file: ['apps', app('Replaced the installer of')],
  deleted_catalog_app_file: ['apps', app('Removed the installer file of')],
  deleted_catalog_app: ['apps', app('Deleted', ' from the App Catalog')],
  requested_catalog_app_install: ['apps', (d) => `Asked for ${quoted(d.app_name, 'an app')} to be installed`],

  requested_password_change: ['keys', named('Asked for a new password for the account', 'account', '')],
  viewed_device_password: ['keys', named('Looked at the new password of the account', 'account', '')],
  viewed_recovery_key: ['keys', said('Looked at the BitLocker recovery key')],
  viewed_archived_recovery_key: ['keys', said("Looked at a deleted device's BitLocker recovery key")],
  requested_new_recovery_key: ['keys', (d) => (d.replace ? 'Asked for a new BitLocker recovery key' : 'Asked to turn BitLocker on and store its recovery key')],

  requested_device_lock: ['lock', said('Asked to lock the device')],
  withdrew_device_lock: ['lock', said('Withdrew the lock')],
  requested_device_erase: ['lock', said('Asked to erase the device')],
  withdrew_device_erase: ['lock', said('Withdrew the erase')],
  dismissed_device_erase: ['lock', said('Dismissed the erase that did not go through')],

  closed_alert: ['alerts', (d) => `Marked the alert "${TYPE_LABELS[text(d.alert_type) as keyof typeof TYPE_LABELS] ?? text(d.alert_type)}" as done`],

  created_user: ['users', named('Added the user', 'user_name', '')],
  deleted_user: ['users', named('Deleted the user', 'user_name', '')],
  user_added_by_sso: ['users', said('Got an account by signing in with single sign-on')],
  changed_user_global_role: ['users', (d) => `Gave ${text(d.user_name) || 'a user'} the role ${text(d.role)}`],
  deleted_user_global_role: ['users', (d) => `Took the role ${text(d.role)} from ${text(d.user_name) || 'a user'}`],

  edited_agent_options: ['settings', said('Changed the agent options')],
  edited_enroll_secrets: ['settings', said('Changed the enroll secrets')],
  changed_org_logo: ['settings', said('Changed the logo')],
  deleted_org_logo: ['settings', said('Removed the logo')],
  enabled_windows_mdm: ['settings', said('Turned Windows MDM on')],
  disabled_windows_mdm: ['settings', said('Turned Windows MDM off')],
  enabled_agent_protection: ['settings', said('Turned agent protection on')],
  disabled_agent_protection: ['settings', said('Turned agent protection off')],
  added_agent_installer: ['settings', (d) => `Uploaded the agent installer ${quoted(d.file_name, '')}${d.version ? ` (${text(d.version)})` : ''}`],
  deleted_agent_installer: ['settings', said('Removed the agent installer')],
  created_macos_profile: ['settings', named('Added the configuration profile', 'profile_name', '')],
  deleted_macos_profile: ['settings', named('Deleted the configuration profile', 'profile_name', '')],
  created_windows_profile: ['settings', named('Added the configuration profile', 'profile_name', '')],
  deleted_windows_profile: ['settings', named('Deleted the configuration profile', 'profile_name', '')],
  edited_macos_profile: ['settings', named('Changed the configuration profile', 'profile_name', '')],
  edited_windows_profile: ['settings', named('Changed the configuration profile', 'profile_name', '')],
  created_declaration_profile: ['settings', named('Added the configuration profile', 'profile_name', '')],
  edited_declaration_profile: ['settings', named('Changed the configuration profile', 'profile_name', '')],
  deleted_declaration_profile: ['settings', named('Deleted the configuration profile', 'profile_name', '')],
  created_custom_variable: ['settings', named('Added the variable', 'custom_variable_name', '')],
  updated_custom_variable: ['settings', named('Changed the variable', 'custom_variable_name', '')],
  deleted_custom_variable: ['settings', named('Deleted the variable', 'custom_variable_name', '')],
}

// A kind without words of its own, such as one a later Fleet brings: its name, and what it was about.
function plain(type: string, d: Details) {
  const words = type.replaceAll('_', ' ')
  const about = Object.entries(d).find(([k, v]) => /(_name|^name|_title)$/.test(k) && !/^(team|fleet|host_display)_name$/.test(k) && text(v))
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}${about ? `: "${text(about[1])}"` : ''}`
}

const details = (e: LogEntry): Details => e.details ?? {}

export const areaOf = (e: LogEntry): Area => KINDS[e.type]?.[0] ?? 'other'
export const whatOf = (e: LogEntry) => (KINDS[e.type]?.[1](details(e)) ?? plain(e.type, details(e))).trim()

// Fleet itself did it (a failing policy's script, say). Nobody: a device that enrolled, a failed sign-in.
export const FLEET_ITSELF = 'fleet'
export const whoKey = (e: LogEntry) => (e.fleet_initiated ? FLEET_ITSELF : e.actor_email || e.actor_full_name || '')
export const whoOf = (e: LogEntry) => (e.fleet_initiated ? 'Fleet' : e.actor_full_name || e.actor_email || '')

export function devicesOf(e: LogEntry): string[] {
  const d = details(e)
  return list(d.host_names).length ? list(d.host_names) : [text(d.host_display_name) || text(d.host_serial)].filter(Boolean)
}
// The one device it was about, for a link to its page.
export const deviceIdOf = (e: LogEntry) => (devicesOf(e).length === 1 ? Number(details(e).host_id ?? list(details(e).host_ids)[0]) || null : null)

export const logSearchText = (e: LogEntry) => [whoOf(e), e.actor_email, whatOf(e), text(details(e).host_serial), ...devicesOf(e)]
