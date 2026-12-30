import type { BadgeColor } from '../components/Badge'
import { cancelRun, cancelUnknownRun } from '../api/actions'
import type { HostScriptActivity, ScriptResult, ScriptRun } from '../api/fleet'
import { confirmAction } from '../utils/feedback'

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

export type DeviceRun = HostScriptActivity & { ours?: ScriptRun; started_by: string }

export const ONE_TIME = 'One-time script'

// The runs of one device, Fleet's own record joined with our fork's. runsReadAt: how old the latter is.
export function deviceRuns(activities: HostScriptActivity[], runs: ScriptRun[], hostId: number, runsReadAt: number): DeviceRun[] {
  const time = (s?: string) => (s ? Date.parse(s) : Date.now())
  const listed = new Set(activities.map((a) => a.execution_id))
  // Ours that ended without an answer and that Fleet no longer lists by their id: canceled, or just about to be noted so.
  const unanswered = runs.filter((r) => r.host_id === hostId && r.exit_code === null && !listed.has(r.execution_id))
  const joined = activities.map((a): DeviceRun => {
    let ours = runs.find((r) => r.execution_id === a.execution_id)
    if (a.canceled) {
      // Before our server kept which run it was: the one of that name that ended closest to the cancel.
      const off = (r: ScriptRun) => Math.abs(time(r.finished_at) - time(a.created_at))
      ours = a.started
        ? unanswered.find((r) => r.execution_id === a.started!.execution_id)
        : unanswered
            .filter((r) => (!a.saved || r.script_name === a.script_name) && time(r.queued_at) <= time(a.created_at) + 1000)
            .sort((x, y) => off(x) - off(y))[0]
      if (ours) unanswered.splice(unanswered.indexOf(ours), 1)
    }
    const by = a.canceled && a.policy_name ? `Policy: ${a.policy_name}` : a.actor ?? (a.policy_name ? `Policy: ${a.policy_name}` : a.canceled ? '' : 'Fleet')
    return {
      ...a,
      ours,
      // Without a name, and not ours either: one that is not saved. Unless our list is older than the run, or does
      // not go back far enough to tell (canceled long ago).
      script_name: ours?.script_name || (a.saved || (a.waiting ? time(a.created_at) >= runsReadAt : a.canceled && !a.started) ? a.script_name : ONE_TIME),
      started_by: ours ? runStartedBy(ours) : by,
    }
  })
  // Withdrawn by our server itself (a lock, an erase): Fleet has no record of those.
  const withdrawn = unanswered
    .filter((r) => r.finished_at)
    .map((r): DeviceRun => ({
      id: r.execution_id, execution_id: r.execution_id, script_name: r.script_name, created_at: r.finished_at!, actor: null, policy_name: null,
      waiting: false, canceled: true, saved: false, ours: r, started_by: runStartedBy(r),
    }))
  return [...joined.filter((r) => r.waiting), ...[...joined.filter((r) => !r.waiting), ...withdrawn].sort((x, y) => time(y.created_at) - time(x.created_at))]
}

export const RESULT_FILTERS = [
  { value: 'waiting', label: 'Waiting' },
  { value: 'ran', label: 'Ran' },
  { value: 'failed', label: 'Failed' },
  { value: 'canceled', label: 'Canceled' },
] as const

export function matchesResult(r: ScriptRun, f: string) {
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

// A lock and an erase are withdrawn next to the device's name instead: that knows whether the device has it already.
const OWN_WITHDRAW = ['builtin:lock-device', 'builtin:lock-restore', 'builtin:erase-device']
export const canCancel = (r: ScriptRun) => !r.finished_at && r.host_exists && !OWN_WITHDRAW.includes(r.script)
// For a run from Fleet's own lists. One our list does not have (yet) is looked at before it is canceled.
export const canCancelWaiting = (ours: ScriptRun | undefined) => !ours || canCancel(ours)

// ours: our fork's own record of the run; a saved or one-time script someone ran on one device has none.
export function askCancelRun({ hostId, hostName, executionId, name, ours, onDone }: {
  hostId: number; hostName: string; executionId: string; name: string; ours?: ScriptRun; onDone?: () => void
}) {
  const already = ours?.script === 'builtin:change-password'
    ? 'If the device already has it, the password still changes and Fleet will not know the new one: change it again then.'
    : 'If the device already has it, it still finishes, and Fleet ignores the result.'
  const policy = ours?.source === 'policy' ? ` For the policy "${ours.policy_name}", Fleet does not try again on this device until it passes and then fails again.` : ''
  confirmAction({
    title: `Cancel "${name}" on ${hostName}?`,
    description: `The device will not be asked to run it. ${already}${policy}`,
    confirmLabel: 'Cancel run',
    keepLabel: 'Keep it',
    run: async () => {
      await (ours ? cancelRun : cancelUnknownRun)(hostId, executionId)
      onDone?.()
    },
    done: 'Run canceled.',
  })
}
