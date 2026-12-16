import type { BadgeColor } from '../components/Badge'
import type { ScriptResult, ScriptRun } from '../api/fleet'

// Who started one of our fork's runs.
export function runStartedBy(r: ScriptRun) {
  if (r.source === 'policy') return `Policy: ${r.policy_name || 'deleted policy'}`
  if (r.source === 'user') return r.user_email || 'A user'
  if (r.source === 'device') return r.user_email ? `${r.user_email}, at the device` : "The device's user"
  return 'Fleet, as a follow-up'
}

export type RunResult = { label: string; color: BadgeColor }

// Fleet's exit codes for runs that never got to the script's own end: -1 the device stopped it
// (time limit), -2 scripts are turned off on the device.
export function resultOf(r: Pick<ScriptResult, 'exit_code' | 'host_timeout'>, canceled = false): RunResult {
  if (canceled) return { label: 'Canceled', color: 'gray' }
  if (r.host_timeout || r.exit_code === -1) return { label: 'Timed out', color: 'red' }
  if (r.exit_code === null) return { label: 'Waiting for the device', color: 'yellow' }
  if (r.exit_code === -2) return { label: 'Scripts are off on the device', color: 'red' }
  return r.exit_code === 0 ? { label: 'Ran', color: 'green' } : { label: `Failed (exit code ${r.exit_code})`, color: 'red' }
}

// The result of one of our fork's runs, from its own record.
export const forkRunResult = (r: ScriptRun): RunResult =>
  resultOf({ exit_code: r.finished_at ? r.exit_code : null, host_timeout: false }, !!r.finished_at && r.exit_code === null)

export const RESULT_FILTERS = [
  { value: 'waiting', label: 'Waiting' },
  { value: 'ran', label: 'Ran' },
  { value: 'failed', label: 'Failed' },
  { value: 'canceled', label: 'Canceled' },
] as const
export type ResultFilter = (typeof RESULT_FILTERS)[number]['value']

export function matchesResult(r: ScriptRun, f: ResultFilter) {
  if (f === 'waiting') return !r.finished_at
  if (f === 'canceled') return !!r.finished_at && r.exit_code === null
  if (f === 'ran') return !!r.finished_at && r.exit_code === 0
  return !!r.finished_at && r.exit_code !== null && r.exit_code !== 0
}

export const STARTED_BY_FILTERS = [
  { value: 'policy', label: 'A failing policy' },
  { value: 'user', label: 'IT' },
  { value: 'device', label: "The device's user" },
  { value: 'system', label: 'Fleet, as a follow-up' },
] as const
export type StartedByFilter = ScriptRun['source']
