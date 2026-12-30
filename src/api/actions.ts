import { api, apiBytes, ApiError, withQuery } from './client'
import { queryClient, refresh } from './queryClient'
import { eachOf } from '../utils/eachOf'
import { refetchAsked } from '../utils/refetch'
import { saveFile } from '../utils/saveFile'
import { saveZip } from '../utils/zip'
import { isBuiltInScript, queuedBatchRun, readScriptResult, runCanceled, type BatchDevice, type GroupAssignments, type ReportAnswer, type ReportRun, type Script } from './fleet'

// Every change the app makes in Fleet. Each one reads again what it changed.

const form = (parts: [string, string | Blob, string?][]) => {
  const f = new FormData()
  // Order matters to our fork's upload: it reads the parts as they arrive.
  for (const [name, value, fileName] of parts) {
    if (fileName && value instanceof Blob) f.append(name, value, fileName)
    else f.append(name, value)
  }
  return f
}

// --- Devices ----------------------------------------------------------------

const ONBOARDING = ['hosts', 'onboarding'] // read by useOnboarding

export async function setDisplayName(hostId: number, name: string) {
  await api('PUT', `/custom/hosts/${hostId}/name`, { name })
  await refresh(['host', hostId], ['hosts'])
}

// Fleet free can set the email ("custom" source); removing it is our fork's.
export async function setUsedBy(hostId: number, email: string) {
  if (email.trim()) await api('PUT', `/hosts/${hostId}/device_mapping`, { email: email.trim(), source: 'custom' })
  else await api('DELETE', `/custom/hosts/${hostId}/used_by`)
  await refresh(['host', hostId], ['hosts'])
}

export async function setHostGroup(hostId: number, groupId: number | null) {
  await api('PUT', `/custom/hosts/${hostId}/group`, { group_id: groupId })
  await refresh(['groups'], ['host', hostId], ONBOARDING)
}

// Several devices at once: into a group in one call; out of their groups one by one.
export async function setHostsGroup(hostIds: number[], groupId: number | null) {
  if (groupId) await api('POST', `/custom/groups/${groupId}/hosts`, { host_ids: hostIds })
  else for (const id of hostIds) await api('PUT', `/custom/hosts/${id}/group`, { group_id: null })
  await refresh(['groups'], ['hosts'])
}

export async function refetchHosts(hostIds: number[]) {
  for (const id of hostIds) {
    await api('POST', `/hosts/${id}/refetch`)
    refetchAsked(id)
  }
  await refresh(...hostIds.map((id) => ['host', id]))
}

// --- Onboarding

// Both answer with the devices they were done for.
// newPassword: the account on each device that Windows is to ask for a new password at the next sign-in. Nothing about it
// stands in the way of the hand-over; the answer says on which devices it could not be done.
export type HandedOver = { host_ids: number[]; not_asked?: { host_id: number; reason: string }[]; still_asking?: number[] }
export async function handOver(hostIds: number[], newPassword: { host_id: number; username: string }[] = []) {
  const done = await api<HandedOver>('POST', '/custom/onboarding/hand_over', { host_ids: hostIds, new_password: newPassword })
  await refresh(ONBOARDING, ['notifications'])
  return done
}

export async function undoHandOver(hostIds: number[]) {
  const done = await api<HandedOver>('POST', '/custom/onboarding/undo_hand_over', { host_ids: hostIds })
  await refresh(ONBOARDING)
  return done
}

export async function setHandOverDate(hostIds: number[], day: string) {
  try {
    for (const id of hostIds) {
      try {
        await api('PUT', `/custom/onboarding/hosts/${id}`, { due_on: day })
      } catch (e) {
        // Handed over or deleted meanwhile, one of several has no date to set any more.
        if (hostIds.length === 1 || !(e instanceof ApiError && [404, 409].includes(e.status))) throw e
      }
    }
  } finally {
    await refresh(ONBOARDING, ['notifications'])
  }
}

// The username and full name of a Windows account. Answers with the script run that changes them.
export async function changeAccountName(hostId: number, v: { username: string; new_username: string; name: string }) {
  const { execution_id } = await api<{ execution_id: string }>('POST', `/custom/hosts/${hostId}/account_name`, v)
  await refresh(['host', hostId, 'script_activities'], ['script_runs'])
  return execution_id
}

export async function deleteHosts(hostIds: number[]) {
  if (hostIds.length === 1) await api('DELETE', `/hosts/${hostIds[0]}`)
  else await api('POST', '/hosts/delete', { ids: hostIds })
  await refresh(['hosts'], ['groups'])
}

export async function hostAction(hostId: number, action: 'restart' | 'shutdown') {
  await api('POST', `/custom/hosts/${hostId}/actions/${action}`)
  await refresh(['host', hostId, 'script_activities'], ['script_runs'])
}

export async function runScript(hostId: number, scriptId: number) {
  const res = await api<{ execution_id: string }>('POST', '/scripts/run', { host_id: hostId, script_id: scriptId })
  await refresh(['host', hostId, 'script_activities'])
  return res.execution_id
}

// A script that is not saved in Fleet. Fleet takes one device at a time for those, so each has a run of its own.
// A device it could not be started on has the reason instead; when none could, that is the answer.
export type StartedOn = { host_id: number; execution_id?: string; error?: string }
export async function runOneTimeScript(hostIds: number[], text: string): Promise<StartedOn[]> {
  let failure: unknown
  const runs = await eachOf(hostIds, async (host_id): Promise<StartedOn> => {
    try {
      const { execution_id } = await api<{ execution_id: string }>('POST', '/scripts/run', { host_id, script_contents: text })
      return { host_id, execution_id }
    } catch (e) {
      failure = e
      return { host_id, error: e instanceof Error ? e.message : 'It could not be started.' }
    }
  })
  if (runs.every((r) => r.error)) throw failure
  await refresh(['script_runs'], ...hostIds.map((id) => ['host', id, 'script_activities']))
  return runs
}

export async function runScriptOnDevices(scriptId: number, hostIds: number[]) {
  const res = await api<{ batch_execution_id: string }>('POST', '/scripts/run/batch', { script_id: scriptId, host_ids: hostIds })
  await refresh(['script_batches'], ['logs'], ...hostIds.map((id) => ['host', id, 'script_activities']))
  return res.batch_execution_id
}
// For removing several things one by one: one that is gone already is no reason to stop.
const unlessGone = (call: Promise<unknown>) =>
  call.catch((e) => {
    if (!(e instanceof ApiError && e.status === 404)) throw e
  })

// Fleet's own cancel misses a device that has something else to do first (it calls the run canceled there, and still
// runs it) and leaves no trace on any device. So each device's run is canceled on its own before.
export async function cancelBatch(batchId: string, waiting: BatchDevice[]) {
  try {
    for (const d of waiting) {
      const run = d.script_execution_id || (await queuedBatchRun(d.id, batchId))
      if (run) await unlessGone(api('DELETE', `/hosts/${d.id}/activities/upcoming/${encodeURIComponent(run)}`))
    }
    await api('POST', `/scripts/batch/${encodeURIComponent(batchId)}/cancel`)
  } finally {
    await refresh(['script_batches'], ['logs'], ...waiting.map((d) => ['host', d.id, 'script_activities']))
  }
}

// Fleet drops the run from the device's queue. A device that has it already still finishes it; its answer is not looked at.
export async function cancelRun(hostId: number, executionId: string) {
  await api('DELETE', `/hosts/${hostId}/activities/upcoming/${encodeURIComponent(executionId)}`)
  runCanceled(executionId)
  await refresh(['host', hostId], ['script_runs'], ['script_result', executionId], ['logs'])
}

// Several, on a device each. One that is through already keeps its answer.
export async function cancelRuns(runs: { host_id: number; execution_id: string }[]) {
  try {
    await eachOf(runs, async ({ host_id, execution_id }) => {
      try {
        await api('DELETE', `/hosts/${host_id}/activities/upcoming/${encodeURIComponent(execution_id)}`)
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e
      }
    })
  } finally {
    await refresh(['script_runs'], ['logs'], ...runs.flatMap((r) => [['host', r.host_id], ['script_result', r.execution_id]]))
  }
}

// For a run our server's own list does not have (yet): it may be a lock or an erase another admin has just asked for,
// and those are withdrawn next to the device's name. The script's text tells, unless it is a saved one.
export async function cancelUnknownRun(hostId: number, executionId: string) {
  const run = await readScriptResult(executionId)
  if (run.script_id == null && isBuiltInScript(run.script_contents)) throw new Error("This looks like one of Fleet's own scripts, such as a lock, so it was not canceled. Reload the page to see which it is.")
  await cancelRun(hostId, executionId)
}

export type PasswordChange = {
  id: number; username: string; force_change: boolean; typed: boolean; sign_out: boolean
  sign_out_result?: 'done' | 'not_signed_in' | 'started' | 'failed' | 'unknown'
  status: 'pending' | 'ready' | 'done' | 'expired' | 'failed' | 'canceled'; detail?: string; note?: string
  requested_by: string; requested_at: string; changed_at?: string; readable_until?: string
}
export type PasswordOverview = { host_id: number; supported: boolean; configured: boolean; accounts: string[] | null; latest: PasswordChange | null; keep_hours: number }

export const passwordStatus = (hostId: number) => api<PasswordOverview>('GET', `/custom/hosts/${hostId}/password`)

// An empty password: the device makes a random one, readable here afterwards. A typed one is never kept.
export async function changePassword(hostId: number, v: { username: string; force_change: boolean; password: string; sign_out: boolean }) {
  const res = await api<PasswordOverview>('POST', `/custom/hosts/${hostId}/password`, { ...v, password: v.password || undefined })
  await refresh(['host', hostId], ['script_runs'])
  return res
}

// Recorded on the server as a view, with the user's name.
export const revealPassword = (hostId: number, changeId: number) =>
  api<{ username: string; password: string }>('POST', `/custom/hosts/${hostId}/password/reveal`, { change_id: changeId })

// `confirm` must be the device's name exactly as the server knows it.
export async function lockHost(hostId: number, confirm: string) {
  await api('POST', `/custom/hosts/${hostId}/lock`, { confirm })
  await refresh(['host', hostId], ['script_runs'])
}
export async function eraseHost(hostId: number, confirm: string) {
  await api('POST', `/custom/hosts/${hostId}/erase`, { confirm })
  await refresh(['host', hostId], ['script_runs'])
}
export async function withdrawLock(hostId: number) {
  await api('POST', `/custom/hosts/${hostId}/lock/cancel`)
  await refresh(['host', hostId], ['script_runs'])
}
export async function withdrawErase(hostId: number) {
  await api('POST', `/custom/hosts/${hostId}/erase/cancel`)
  await refresh(['host', hostId], ['script_runs'])
}
export async function dismissErase(hostId: number) {
  await api('POST', `/custom/hosts/${hostId}/erase/dismiss`)
  await refresh(['host', hostId], ['notifications'])
}

// replace: a new key although Fleet holds one; else turn BitLocker on and store the key.
export async function runRecoveryKeyScript(hostId: number, replace: boolean) {
  await api('POST', `/custom/hosts/${hostId}/recovery_key/run`, { replace })
  await refresh(['host', hostId], ['script_runs'])
}

export const revealArchivedKey = (id: number) =>
  api<{ keys: { recovery_key_id: string; recovery_password: string }[] | null }>('POST', `/custom/recovery_keys/archive/${id}/reveal`)

// --- Groups ------------------------------------------------------------------

export async function createGroup(v: { name: string; description: string }) {
  const res = await api<{ group: { id: number } }>('POST', '/custom/groups', { name: v.name, description: v.description ?? '' })
  await refresh(['groups'])
  return res.group.id
}

export async function saveGroup(
  id: number,
  v: { name: string; description: string; policy_ids: number[]; enroll_secret: string | null },
  before: { policy_ids: number[]; enroll_secret: string | null },
) {
  await api('PATCH', `/custom/groups/${id}`, { name: v.name, description: v.description ?? '' })
  const same = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x))
  if (!same(v.policy_ids ?? [], before.policy_ids)) await api('PUT', `/custom/groups/${id}/policies`, { policy_ids: v.policy_ids ?? [] })
  if ((v.enroll_secret || null) !== before.enroll_secret) await api('PUT', `/custom/groups/${id}/enroll_secret`, { secret_id: v.enroll_secret || null })
  await refresh(['groups'], ['enroll_secrets'], ['policies'])
}

// Refused while the group still has policies: they would suddenly apply to every device.
export async function deleteGroup(id: number) {
  await api('DELETE', `/custom/groups/${id}`)
  await refresh(['groups'], ['enroll_secrets'])
}

// --- Policies ----------------------------------------------------------------

export type PolicyValues = {
  name: string; query: string; description: string; resolution: string; platform: string[]; groups: number[]
  on_failure: 'check' | 'notify' | 'script'; script_windows: string | null; script_macos: string | null
  attempts: number; wait_minutes: number; then: 'notify' | 'nothing'
}

// In one step: group by group, the policy would for a moment be in none, and so for every device.
async function setPolicyGroups(policyId: number, groupIds: number[]) {
  const before = (await api<GroupAssignments>('GET', '/custom/groups/assignments')).policy_groups[String(policyId)] ?? []
  if (before.length === groupIds.length && before.every((g) => groupIds.includes(g))) return
  await api('PUT', `/custom/policies/${policyId}/groups`, { group_ids: groupIds })
}

// The server checks every field even when only "check" or "notify" is chosen: send the defaults then.
async function setPolicyAutomation(policyId: number, v: PolicyValues, paused = false) {
  const script = v.on_failure === 'script'
  await api('PUT', `/custom/automation/policies/${policyId}`, {
    action: v.on_failure ?? 'check',
    script_windows: (script && v.script_windows) || '',
    script_macos: (script && v.script_macos) || '',
    attempts: script ? Number(v.attempts) : 1,
    wait_minutes: script ? Number(v.wait_minutes) : 60,
    when_exhausted: script ? v.then : 'notify',
    paused,
  })
}

// Fleet's own fields only: on Fleet free any Premium field, even false, is refused.
const fleetPolicy = (v: PolicyValues) => ({
  name: v.name, query: v.query, description: v.description ?? '', resolution: v.resolution ?? '', platform: (v.platform ?? []).join(','),
})

export async function createPolicy(v: PolicyValues) {
  const { policy } = await api<{ policy: { id: number } }>('POST', '/policies', fleetPolicy(v))
  await setPolicyGroups(policy.id, v.groups ?? [])
  await setPolicyAutomation(policy.id, v)
  await refresh(['policies'], ['groups'], ['automation'])
  return policy.id
}

// A built-in policy: Fleet's own fields stay as the set made them; only groups and "On failure" change.
export async function saveBuiltinPolicy(id: number, v: PolicyValues, paused: boolean) {
  await setPolicyGroups(id, v.groups ?? [])
  await setPolicyAutomation(id, v, paused)
  await refresh(['policies'], ['groups'], ['automation'])
}

export async function savePolicy(id: number, v: PolicyValues, paused: boolean) {
  await api('PATCH', `/policies/${id}`, fleetPolicy(v))
  await setPolicyGroups(id, v.groups ?? [])
  await setPolicyAutomation(id, v, paused)
  await refresh(['policies'], ['groups'], ['automation'])
}

export async function deletePolicies(ids: number[]) {
  await api('POST', '/policies/delete', { ids })
  await refresh(['policies'], ['groups'], ['automation'])
}

// On: the set's policies are made (or a policy of the same name is taken over). Off: they are deleted, with their results.
export async function setBuiltinSet(key: string, enabled: boolean) {
  await api('PUT', `/custom/builtin_policies/${key}`, { enabled })
  await refresh(['builtin_policies'], ['policies'], ['groups'], ['automation'])
}

export async function setAutomationEnabled(enabled: boolean) {
  await api('PUT', '/custom/automation', { enabled })
  await refresh(['automation'])
}

// --- Scripts -----------------------------------------------------------------

// Fleet keeps a script as a file: the file's name is the script's name.
export async function createScript(name: string, text: string) {
  const res = await api<{ script_id: number }>('POST', '/scripts', form([['script', new Blob([text], { type: 'text/plain' }), name]]))
  await refresh(['scripts'], ['automation'])
  return res.script_id
}
export async function updateScript(id: number, name: string, text: string) {
  await api('PATCH', `/scripts/${id}`, form([['script', new Blob([text], { type: 'text/plain' }), name]]))
  await refresh(['scripts'])
}
export async function deleteScripts(ids: number[]) {
  for (const id of ids) await api('DELETE', `/scripts/${id}`)
  await refresh(['scripts'], ['automation'])
}

// --- Reports -----------------------------------------------------------------

export type ReportValues = { name: string; description: string; platform: string[]; query: string }
const fleetReport = (v: ReportValues) => ({ name: v.name.trim(), description: v.description ?? '', query: v.query, platform: (v.platform ?? []).join(',') })

// Interval 0: Fleet never asks by itself, only when someone runs it.
export async function createReport(v: ReportValues) {
  const { report } = await api<{ report: { id: number } }>('POST', '/reports', { ...fleetReport(v), interval: 0 })
  await refresh(['reports'])
  return report.id
}
export async function saveReport(id: number, v: ReportValues) {
  await api('PATCH', `/reports/${id}`, fleetReport(v))
  queryClient.removeQueries({ queryKey: ['report_run', id] }) // the answers on screen were to the old question
  await refresh(['reports'])
}
// Asks the devices now. Fleet answers when every one has, or after 25 seconds with what came in.
export async function runReport({ id, query }: { id: number; query: string }, hostIds: number[]) {
  const res = await api<{ results: ReportAnswer[] | null }>('POST', `/reports/${id}/run`, { host_ids: hostIds })
  queryClient.setQueryData<ReportRun>(['report_run', id], { query, asked: hostIds, results: res.results ?? [], at: new Date().toISOString() })
}
// One device, a question that is not saved anywhere: does it pass the policy the query would make?
// A policy passes on a device where its query finds something.
export async function testPolicy(hostId: number, query: string): Promise<{ passes: boolean } | { problem: string }> {
  const res = await api<{ status: string; rows: Record<string, string>[] | null; error?: string }>('POST', `/hosts/${hostId}/query`, { query })
  if (res.error) return { problem: /^timeout waiting/i.test(res.error) ? 'The device did not answer within 25 seconds.' : res.error }
  if (res.status !== 'online') return { problem: 'The device has just gone offline.' }
  return { passes: !!res.rows?.length }
}
export async function deleteReports(ids: number[]) {
  await api('POST', '/reports/delete', { ids })
  await refresh(['reports'])
}

// --- App catalog -------------------------------------------------------------

export type AppSettings = {
  name?: string; version?: string; install_args?: string; all_groups?: boolean; group_ids?: number[]; url?: string; remove_old?: boolean; allow_unsigned?: boolean
  software_title_id?: number; fleet_updates?: boolean; required?: boolean; hidden?: boolean; description?: string
}

// With a file: one upload (settings first, then the file). With only a link: the server downloads it to check it.
export async function createApp(settings: AppSettings, file: File | null) {
  const res = file
    ? await api<{ app: { id: number } }>('POST', '/custom/apps', form([['settings', JSON.stringify(settings)], ['file', file, file.name]]))
    : await api<{ app: { id: number } }>('POST', '/custom/apps/link', { ...settings, allow_unsigned: undefined })
  await refresh(['apps'])
  return res.app.id
}

export async function saveApp(id: number, settings: AppSettings, file: File | null) {
  await api('PATCH', `/custom/apps/${id}`, { ...settings, allow_unsigned: undefined })
  if (file) await api('POST', `/custom/apps/${id}/file`, form([['settings', JSON.stringify({ allow_unsigned: settings.allow_unsigned })], ['file', file, file.name]]))
  await refresh(['apps'])
}

export async function deleteApps(ids: number[]) {
  for (const id of ids) await api('DELETE', `/custom/apps/${id}`)
  await refresh(['apps'])
}

export async function removeAppFile(id: number) {
  await api('DELETE', `/custom/apps/${id}/file`)
  await refresh(['apps'])
}

export async function installApp(appId: number, hostId: number) {
  await api('POST', `/custom/apps/${appId}/install`, { host_id: hostId })
  await refresh(['host', hostId], ['script_runs'], ['apps'])
}

// Asks the vendor's server now, as the daily check does. Can take as long as the download.
export async function checkAppLink(id: number) {
  await api('POST', `/custom/apps/${id}/check_link`)
  await refresh(['apps'])
}

// --- Notifications -----------------------------------------------------------

export async function markDone(ids: number[]) {
  for (const id of ids) await api('POST', `/custom/notifications/${id}/done`)
  await refresh(['notifications'])
}

// --- Users -------------------------------------------------------------------

type Role = 'admin' | 'maintainer' | 'observer'

// Returns the API key of an API-only user: Fleet shows it this once.
export async function createUser(v: { kind: 'person' | 'api'; name: string; email: string; authentication: 'sso' | 'password'; password: string; global_role: Role }) {
  let token: string | undefined
  if (v.kind === 'api') {
    token = (await api<{ token: string }>('POST', '/users/api_only', { name: v.name, global_role: v.global_role })).token
  } else {
    const sso = v.authentication === 'sso'
    // A password IT made up is temporary: the person picks their own at the first sign-in.
    await api('POST', '/users/admin', { name: v.name, email: v.email, global_role: v.global_role, sso_enabled: sso, ...(sso ? {} : { password: v.password, admin_forced_password_reset: true }) })
  }
  await refresh(['users'])
  return token
}

// An email changed by an admin waits for the person to confirm it (Fleet emails them), so it is only sent when changed.
export async function saveUser(id: number, v: { name: string; email?: string; authentication?: 'sso' | 'password'; global_role: Role }, beforeEmail: string) {
  await api('PATCH', `/users/${id}`, {
    name: v.name,
    global_role: v.global_role,
    ...(v.authentication ? { sso_enabled: v.authentication === 'sso' } : {}),
    ...(v.email && v.email !== beforeEmail ? { email: v.email } : {}),
  })
  await refresh(['users'])
}

export async function deleteUsers(ids: number[]) {
  for (const id of ids) await api('DELETE', `/users/${id}`)
  await refresh(['users'])
}
export async function requirePasswordReset(id: number) {
  await api('POST', `/users/${id}/require_password_reset`, { require: true })
  await refresh(['users'])
}

// The signed-in person's own account.
export async function saveMyName(id: number, name: string) {
  await api('PATCH', `/users/${id}`, { name })
  await refresh(['me'], ['users'])
}
// Ends every session of theirs, this one too: they sign in again with the new password.
export const changeMyPassword = (oldPassword: string, newPassword: string) =>
  api('POST', '/change_password', { old_password: oldPassword, new_password: newPassword })

export const signOutEverywhere = (id: number) => api('DELETE', `/users/${id}/sessions`)

// --- Enroll secrets ----------------------------------------------------------

// Our fork names a secret by its SHA-256.
async function secretId(secret: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

// Fleet saves the whole list of secrets at once.
async function writeSecrets(change: (list: string[]) => string[]) {
  const { spec } = await api<{ spec: { secrets: { secret: string }[] | null } }>('GET', '/spec/enroll_secret')
  await api('POST', '/spec/enroll_secret', { spec: { secrets: change((spec.secrets ?? []).map((s) => s.secret)).map((secret) => ({ secret })) } })
}

export async function addEnrollSecret(secret: string, groupId: number | null) {
  await writeSecrets((list) => [...list, secret])
  if (groupId) await api('PUT', `/custom/groups/${groupId}/enroll_secret`, { secret_id: await secretId(secret) })
  await refresh(['enroll_secrets'], ['groups'])
}

export async function setSecretGroup(id: string, groupId: number | null, beforeGroupId: number | null) {
  if (beforeGroupId && beforeGroupId !== groupId) await api('PUT', `/custom/groups/${beforeGroupId}/enroll_secret`, { secret_id: null })
  if (groupId && groupId !== beforeGroupId) await api('PUT', `/custom/groups/${groupId}/enroll_secret`, { secret_id: id })
  await refresh(['enroll_secrets'], ['groups'])
}

export async function deleteEnrollSecret(secret: string) {
  await writeSecrets((list) => list.filter((s) => s !== secret))
  await refresh(['enroll_secrets'], ['groups'])
}

// --- Settings ----------------------------------------------------------------

export async function patchConfig(patch: Record<string, unknown>) {
  await api('PATCH', '/config', patch)
  await refresh(['config'])
}

export async function uploadLogo(file: File, mode: 'light' | 'dark') {
  await api('PUT', withQuery('/logo', { mode }), form([['logo', file, file.name]]))
  await refresh(['config'])
}

// Fleet sends the request to fleetdm.com to be signed; the answer is the file to upload to Apple, in base64.
export async function downloadApnsCsr() {
  const { csr } = await api<{ csr: string }>('GET', '/mdm/apple/request_csr')
  const bytes = Uint8Array.from(atob(csr), (c) => c.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'fleet-mdm-apple.csr' })
  a.click()
  URL.revokeObjectURL(url)
}

export async function uploadApnsCertificate(file: File) {
  await api('POST', '/mdm/apple/apns_certificate', form([['certificate', file, file.name]]))
  await refresh(['config'], ['apns'])
}

export async function deleteApnsCertificate() {
  await api('DELETE', '/mdm/apple/apns_certificate')
  await refresh(['config'], ['apns'])
}

// Not a change: the scripts, saved as they are. One as its own file, several as one .zip.
export async function downloadScripts(scripts: Pick<Script, 'id' | 'name' | 'updated_at'>[]) {
  const files = await eachOf(scripts, async ({ id, name, updated_at }) => ({ name, bytes: await apiBytes(withQuery(`/scripts/${id}`, { alt: 'media' })), at: new Date(updated_at) }))
  if (files.length === 1) saveFile(files[0].name, files[0].bytes, 'text/plain')
  else saveZip('scripts.zip', files)
}

// --- Configuration profiles ---------------------------------------------------

// Without a name: the one in a .mobileconfig, or the file's own.
export async function addProfile(file: File, name: string, description: string) {
  const res = await api<{ profile_uuid: string }>('POST', '/configuration_profiles', form([['profile', file, file.name], ...(name ? [['name', name] as [string, string]] : []), ['description', description]]))
  await refresh(['profiles'], ['logs'])
  return res.profile_uuid
}
export async function saveProfile(uuid: string, file: File | null, name: string, description: string) {
  await api('PATCH', `/configuration_profiles/${encodeURIComponent(uuid)}`, form([...(file ? [['profile', file, file.name] as [string, File, string]] : []), ['name', name], ['description', description]]))
  await refresh(['profiles'], ['logs'])
}
export async function deleteProfiles(uuids: string[]) {
  try {
    for (const uuid of uuids) await unlessGone(api('DELETE', `/configuration_profiles/${encodeURIComponent(uuid)}`))
  } finally {
    await refresh(['profiles'], ['logs'])
  }
}

// Agent protection: the switch also adds or removes the built-in "keep MDM connected" profile.
export async function setAgentProtection(enabled: boolean) {
  await api('PUT', '/custom/agent_protection', { enabled })
  await refresh(['agent_protection'], ['host'], ['profiles'])
}

export async function uploadAgentInstaller(file: File) {
  await api('POST', '/custom/agent_protection/installer', form([['file', file, file.name]]))
  await refresh(['agent_protection'])
}

export async function removeAgentInstaller() {
  await api('DELETE', '/custom/agent_protection/installer')
  await refresh(['agent_protection'])
}

// For IT's own work on one device (taking the agent off, a reinstall).
export async function pauseAgentProtection(hostId: number, paused: boolean) {
  await api('PUT', `/custom/hosts/${hostId}/agent_protection`, { paused })
  await refresh(['host', hostId, 'agent_protection'], ['agent_protection'], ['notifications'])
}
