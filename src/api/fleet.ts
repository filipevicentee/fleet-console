import { keepPreviousData, skipToken, useQueries, useQuery } from '@tanstack/react-query'
import { api, ApiError, apiText, withQuery } from './client'
import { isFetching, REFETCH_POLL_MS } from '../utils/refetch'

// --- Fleet's own data -------------------------------------------------------

export type HostStatus = 'online' | 'offline' | 'new' | 'missing'
export type DeviceMapping = { email: string; source: string }

export type Host = {
  id: number
  display_name: string
  hostname: string
  computer_name: string
  platform: string
  status: HostStatus
  seen_time: string
  hardware_serial: string
  device_mapping?: DeviceMapping[] | null
}

export type HostDetails = Host & {
  os_version: string
  hardware_model: string
  cpu_brand: string
  memory: number
  gigs_disk_space_available: number
  gigs_total_disk_space: number
  primary_ip: string
  public_ip: string
  primary_mac: string
  last_restarted_at: string
  batteries?: { cycle_count: number; health: string }[] | null
  orbit_version: string | null
  osquery_version: string
  last_enrolled_at: string
  refetch_requested: boolean
  mdm?: { enrollment_status: string | null } | null
  policies?: { id: number; name: string; response: 'pass' | 'fail' | ''; resolution?: string | null }[] | null
  users?: { username: string; uid: number; type: string; groupname: string }[] | null
}
// What Fleet's list of devices says of each, for the exports.
export type FullHost = HostDetails & {
  hardware_vendor: string
  hardware_marketing_name: string // "MacBook Air (13-inch, M2, 2022)"; empty for a PC
  disk_encryption_enabled?: boolean | null
  created_at: string
  policy_updated_at: string
  software_updated_at: string // the same as created_at until the device has reported its software
}

export const isWindows = (platform: string) => platform === 'windows'
export const isMac = (platform: string) => platform === 'darwin'
export const platformLabel = (platform: string) =>
  ({ darwin: 'macOS', windows: 'Windows', ubuntu: 'Ubuntu', linux: 'Linux', ios: 'iOS', ipados: 'iPadOS', chrome: 'ChromeOS', android: 'Android' })[platform] ?? platform

// The "Used by" email: only the one IT set (source "custom"). Fleet also lists emails it found on the
// device, such as Google accounts in Chrome, which can be anyone's.
export const usedBy = (mapping?: DeviceMapping[] | null) => (mapping ?? []).find((m) => m.source === 'custom')?.email ?? null

export type ListParams = { page?: number; perPage?: number; q?: string }

export function useHosts({ page = 1, perPage = 20, q }: ListParams, extra: Record<string, string | number> = {}) {
  return useQuery({
    queryKey: ['hosts', page, perPage, q ?? '', extra],
    queryFn: async () => {
      const query = { query: q, ...extra }
      const [list, count] = await Promise.all([
        api<{ hosts: Host[] }>('GET', withQuery('/hosts', { ...query, page: page - 1, per_page: perPage, device_mapping: true, order_key: 'display_name', order_direction: 'asc' })),
        api<{ count: number }>('GET', withQuery('/hosts/count', query)),
      ])
      return { hosts: list.hosts ?? [], count: count.count }
    },
    placeholderData: keepPreviousData,
  })
}

// Fleet sends this list while it is still reading it. When that fails half-way the answer still counts as good, with
// only the devices read so far and the reason: never take those for all of them.
async function everyHost<T>(params: Record<string, true>) {
  const { hosts, error } = await api<{ hosts: T[] | null; error?: string }>('GET', withQuery('/hosts', { device_mapping: true, ...params }))
  if (error) throw new Error(`Fleet could not list every device: ${error}`)
  return hosts ?? []
}

// Reads a long list from Fleet page by page, until it has them all.
async function everyPage<T>(read: (page: { page: number; per_page: number }) => Promise<{ items?: T[] | null; count: number }>) {
  const all: T[] = []
  for (let page = 0; ; page++) {
    const { items, count } = await read({ page, per_page: 1000 })
    all.push(...(items ?? []))
    if (!items?.length || all.length >= count) return all
  }
}

// Every device at once. Fleet's own list takes one value per filter and does not search every name,
// so the Devices page and the search by device on Alerts filter this one here.
export const useAllHosts = (enabled = true, refetchInterval?: number) =>
  useQuery({
    queryKey: ['hosts', 'all'],
    enabled,
    refetchInterval,
    queryFn: () => everyHost<Host>({}),
  })

// "with": what Fleet only adds to the list when asked.
export const readFullHosts = (withWhat: { populate_users?: true; populate_policies?: true }) => everyHost<FullHost>(withWhat)

// What a search by device looks at: its name, the computer's own names, the serial number and its user.
export const hostSearchText = (h: Host) => [h.display_name, h.computer_name, h.hostname, h.hardware_serial, usedBy(h.device_mapping)]

// The devices being set up and not given to anybody yet, each with its checklist (our fork's).
export type ChecklistItem = {
  key: 'mdm' | 'apps' | 'policies' | 'used_by'
  name: string
  state: 'done' | 'open' | 'unknown' // unknown: the device has not told Fleet yet
  detail?: string
}
export type Onboarding = {
  host_id: number
  added_at: string
  due_on: string // "2027-01-31" or ""
  checklist: ChecklistItem[]
  // Windows: the accounts that can be asked for a new password, and the one that is most likely the person's.
  accounts?: string[]
  account?: string
}

// null: a server from before onboarding, on which every device is in use.
export const useOnboarding = () =>
  useQuery({
    queryKey: ['hosts', 'onboarding'],
    refetchInterval: 60_000,
    queryFn: async () => {
      try {
        return (await api<{ devices: Onboarding[] }>('GET', '/custom/onboarding')).devices
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null
        throw e
      }
    },
  })

export const useHost = (id: number) =>
  useQuery({
    queryKey: ['host', id],
    queryFn: async () => (await api<{ host: HostDetails }>('GET', `/hosts/${id}`)).host,
    // While a refetch is under way, ask again until the device has sent its details.
    refetchInterval: (q) => (q.state.data && isFetching(q.state.data) ? REFETCH_POLL_MS : false),
  })

export const useHostUsedBy = (id: number) =>
  useQuery({ queryKey: ['host', id, 'used_by'], queryFn: async () => usedBy((await api<{ device_mapping: DeviceMapping[] | null }>('GET', `/hosts/${id}/device_mapping`)).device_mapping) })

export type HostSoftware = { id: number; name: string; display_name?: string; source: string; installed_versions?: { version: string }[] | null }

export const useHostSoftware = (id: number, page: number, perPage: number) =>
  useQuery({
    queryKey: ['host', id, 'software', page, perPage],
    queryFn: () => api<{ software: HostSoftware[] | null; count: number }>('GET', withQuery(`/hosts/${id}/software`, { page: page - 1, per_page: perPage, order_key: 'name' })),
    placeholderData: keepPreviousData,
  })

export type SoftwareTitle = {
  id: number; name: string; display_name?: string; source: string; hosts_count: number; versions_count: number
  versions: { id: number; version: string; vulnerabilities: string[] | null }[] | null
}
type SoftwareParams = Record<string, string | number | boolean | undefined>
const readSoftwareTitles = (params: SoftwareParams) =>
  api<{ software_titles: SoftwareTitle[] | null; count: number }>('GET', withQuery('/software/titles', { ...params, order_key: 'hosts_count', order_direction: 'desc' }))

export type SoftwareFilters = { sources: string[]; vulnerable?: boolean }
// Fleet lists one source at a time and has no "without vulnerabilities": that is for the caller to leave out.
async function fromSources<T>({ sources, vulnerable }: SoftwareFilters, read: (params: SoftwareParams) => Promise<T[] | null | undefined>) {
  const wanted = sources.length ? sources : [undefined]
  return (await Promise.all(wanted.map((source) => read({ source, vulnerable: vulnerable || undefined })))).flatMap((part) => part ?? [])
}

// Every title the filters let through.
async function allSoftwareTitles(filters: SoftwareFilters, query?: string) {
  const { vulnerable } = filters
  return (await fromSources(filters, async (params) => (await readSoftwareTitles({ ...params, query })).software_titles))
    .filter((t) => vulnerable !== false || !t.versions?.some((v) => v.vulnerabilities?.length))
    .sort((a, b) => b.hosts_count - a.hosts_count || a.name.localeCompare(b.name))
}

// The same by version, each with its own count of devices.
export type SoftwareVersion = { id: number; name: string; display_name?: string; version: string; vendor?: string; source: string; hosts_count?: number; vulnerabilities: { cve: string }[] | null }
export const allSoftwareVersions = async (filters: SoftwareFilters) =>
  (await fromSources(filters, (params) => everyPage(async (page) => {
    const { software, count } = await api<{ software?: SoftwareVersion[] | null; count: number }>('GET', withQuery('/software/versions', { ...params, ...page, order_key: 'id', order_direction: 'asc' }))
    return { items: software, count }
  })))
    .filter((v) => filters.vulnerable !== false || !v.vulnerabilities?.length)

// What one question to Fleet can answer is paged there, the rest here.
async function softwareTitlesPage(filters: SoftwareFilters, page: number, perPage: number, query?: string) {
  const { sources, vulnerable } = filters
  if (sources.length < 2 && vulnerable !== false) return readSoftwareTitles({ page: page - 1, per_page: perPage, query, source: sources[0], vulnerable })
  const all = await allSoftwareTitles(filters, query)
  return { software_titles: all.slice((page - 1) * perPage, page * perPage), count: all.length }
}

// Every device's software, by title. Fleet counts the devices once an hour.
export const useSoftwareTitles = ({ page = 1, perPage = 20, q }: ListParams, filters: SoftwareFilters, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ['software', page, perPage, q ?? '', filters],
    queryFn: () => softwareTitlesPage(filters, page, perPage, q),
    placeholderData: keepPreviousData,
  })

export type SoftwareTitleDetails = Omit<SoftwareTitle, 'versions'> & {
  extension_for?: string; counts_updated_at: string | null
  versions: { id: number; version: string; vulnerabilities: string[] | null; hosts_count?: number }[] | null
}
export const useSoftwareTitle = (id: number) =>
  useQuery({ queryKey: ['software', 'title', id], queryFn: async () => (await api<{ software_title: SoftwareTitleDetails }>('GET', `/software/titles/${id}`)).software_title })

// The title of one software version, by name, source and browser (what makes a title unique). Null if none.
export async function findSoftwareTitle(v: { name: string; source: string; extension_for?: string }) {
  const res = await api<{ software_titles: (SoftwareTitle & { extension_for?: string })[] | null }>(
    'GET',
    withQuery('/software/titles', { query: v.name, per_page: 100, order_key: 'hosts_count', order_direction: 'desc' }),
  )
  const match = (res.software_titles ?? []).find((t) => t.name === v.name && t.source === v.source && (t.extension_for ?? '') === (v.extension_for ?? ''))
  return match?.id ?? null
}

// One operating system version (name + version) across every device. Fleet counts the devices once an hour.
export type OsVersionDetails = {
  os_version_id: number; name: string; name_only: string; version: string; platform: string; hosts_count: number
  vulnerabilities: { cve: string; created_at: string }[] | null
}
// Only the list tells which version fixes a vulnerability.
export type OsVersionSummary = Omit<OsVersionDetails, 'vulnerabilities'> & { vulnerabilities: { cve: string; resolved_in_version?: string | null }[] | null; vulnerabilities_count: number }
// Every operating system version at once: there are few, and Fleet's list has no text search.
export const readOsVersions = async () => (await api<{ os_versions: OsVersionSummary[] | null }>('GET', withQuery('/os_versions', { per_page: 1000, order_key: 'hosts_count', order_direction: 'desc' }))).os_versions ?? []
export const useOsVersions = (enabled = true) => useQuery({ enabled, queryKey: ['os_versions', 'all'], queryFn: readOsVersions })
export const useOsVersion = (id: number) =>
  useQuery({
    queryKey: ['os_versions', id],
    queryFn: () => api<{ os_version: OsVersionDetails; counts_updated_at: string | null }>('GET', `/os_versions/${id}`),
  })

// Known vulnerabilities on any device. Fleet free has no severity scores (CVSS, EPSS, exploited): those are Premium.
export type Vulnerability = { cve: string; details_link: string; hosts_count: number; created_at: string }
export type VulnerabilityDetails = {
  vulnerability: Vulnerability
  software: { id: number; name: string; version: string; source: string; extension_for?: string; hosts_count?: number; resolved_in_version: string | null }[] | null
  os_versions: { os_version_id: number; name: string; name_only: string; version: string; platform: string; hosts_count: number; resolved_in_version: string | null }[] | null
}
// Null: Fleet knows the CVE but no device has it any more (Fleet answers 204).
export const readVulnerability = async (cve: string) => (await api<VulnerabilityDetails | undefined>('GET', `/vulnerabilities/${encodeURIComponent(cve)}`)) ?? null
export const useVulnerability = (cve: string) => useQuery({ queryKey: ['vulnerabilities', 'one', cve], queryFn: () => readVulnerability(cve) })

const readVulnerabilities = (page: number, perPage: number, query?: string) =>
  api<{ vulnerabilities: Vulnerability[] | null; count: number }>('GET', withQuery('/vulnerabilities', { page, per_page: perPage, query, order_key: 'hosts_count', order_direction: 'desc' }))

export const allVulnerabilities = async () =>
  (await everyPage(async (page) => {
    const { vulnerabilities, count } = await api<{ vulnerabilities: Vulnerability[] | null; count: number }>('GET', withQuery('/vulnerabilities', { ...page, order_key: 'cve', order_direction: 'desc' }))
    return { items: vulnerabilities, count }
  })).sort((a, b) => b.hosts_count - a.hosts_count)

export function useVulnerabilities({ page = 1, perPage = 20, q }: ListParams, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['vulnerabilities', page, perPage, q ?? ''],
    queryFn: () => readVulnerabilities(page - 1, perPage, q),
    placeholderData: keepPreviousData,
  })
}

export type Policy = { id: number; name: string; platform: string; passing_host_count: number; failing_host_count: number; host_count_updated_at: string | null }
export const usePolicies = () =>
  useQuery({ queryKey: ['policies'], queryFn: async () => (await api<{ policies: Policy[] | null }>('GET', '/policies')).policies ?? [] })

export type Script = { id: number; name: string; created_at: string; updated_at: string }
export const useScripts = () =>
  useQuery({ queryKey: ['scripts'], queryFn: async () => (await api<{ scripts: Script[] | null }>('GET', withQuery('/scripts', { per_page: 1000 }))).scripts ?? [] })

export type FleetUser = { id: number; name: string; email: string; global_role: string | null; api_only: boolean; sso_enabled: boolean }
export const useUsers = () =>
  useQuery({ queryKey: ['users'], queryFn: async () => (await api<{ users: FleetUser[] | null }>('GET', '/users')).users ?? [] })

// What people (and Fleet itself) did: Fleet's activity feed, which our fork writes its own actions to as well.
export type LogEntry = {
  id: number; created_at: string; type: string; details?: Record<string, unknown> | null; fleet_initiated?: boolean
  actor_id?: number | null; actor_full_name?: string | null; actor_email?: string | null
}
// What our server adds to Fleet's entry about a canceled run: who had asked for it. "logged": the log has an entry
// of the asking already. Missing for runs canceled before our server kept this.
export type StartedRun = { execution_id: string; name: string; email: string; by_fleet: boolean; policy_name?: string; logged: boolean; at: string }
// Fleet writes "ran" only when a script has finished. A canceled run gets its entry of the asking from here.
function withAskedRuns(entries: LogEntry[]) {
  const asked = entries.flatMap((e): LogEntry[] => {
    const started = e.type === 'canceled_run_script' ? (e.details?.started as StartedRun | undefined) : undefined
    if (!started || started.logged) return []
    return [{
      id: -e.id, created_at: started.at, type: 'requested_script_run', fleet_initiated: started.by_fleet,
      actor_full_name: started.name, actor_email: started.email, details: { ...e.details, policy_name: started.policy_name },
    }]
  })
  return [...entries, ...asked].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id)
}
const LOG_PART = 2000
// All of it, newest first: Fleet's own search only knows who did it. Read in parts.
export const useLogs = () =>
  useQuery({
    queryKey: ['logs'],
    queryFn: async () => {
      const all = new Map<number, LogEntry>()
      for (let page = 0; ; page++) {
        const part = (await api<{ activities: LogEntry[] | null }>('GET', withQuery('/activities', { page, per_page: LOG_PART, order_key: 'id', order_direction: 'desc' }))).activities ?? []
        for (const e of part) all.set(e.id, e) // an entry made meanwhile moves the parts along by one
        if (part.length < LOG_PART) return withAskedRuns([...all.values()])
      }
    },
    staleTime: 0,
    // A long log is only read again when the page is opened.
    refetchInterval: (q) => ((q.state.data?.length ?? 0) < LOG_PART ? 60_000 : false),
  })

// Saved questions to devices. Our console only asks them live; Fleet can also repeat them (interval, 0 = never).
export type Report = {
  id: number; name: string; description: string; query: string; platform: string; interval: number
  author_name: string; author_email: string; created_at: string; updated_at: string
}
export const useReports = () =>
  useQuery({ queryKey: ['reports'], queryFn: async () => (await api<{ reports: Report[] | null }>('GET', withQuery('/reports', { order_key: 'name', order_direction: 'asc' }))).reports ?? [] })
export const useReport = (id: number) =>
  useQuery({ queryKey: ['reports', id], queryFn: async () => (await api<{ report: Report }>('GET', `/reports/${id}`)).report })

export type ReportAnswer = { host_id: number; rows: Record<string, string>[] | null; error: string | null }
export type ReportRun = { query: string; asked: number[]; results: ReportAnswer[]; at: string }
// The last answers, kept for a while so that a look at a device and back does not ask again.
export const useReportAnswers = (id: number) => useQuery<ReportRun>({ queryKey: ['report_run', id], queryFn: skipToken, staleTime: Infinity }).data

// Fleet's whole configuration; the settings pages read their fields from it.
export type FleetConfig = Record<string, unknown>
export const useConfig = () => useQuery({ queryKey: ['config'], queryFn: () => api<FleetConfig>('GET', '/config') })
// Settings, Advanced: while live reports are off, Fleet refuses every question asked live.
export const useLiveReportsOff = () => (useConfig().data?.server_settings as { live_query_disabled?: boolean } | undefined)?.live_query_disabled === true

export type UptimePoint = { timestamp: string; value: number }
// Devices that reported in each hour. Fleet's own chart asks for one day more than it shows.
export const useUptime = (days: number) =>
  useQuery({
    queryKey: ['uptime', days],
    queryFn: () => api<{ total_hosts: number; data: UptimePoint[] | null }>('GET', withQuery('/charts/uptime', { days: days + 1, resolution: 1, tz_offset: new Date().getTimezoneOffset() })),
  })

// Days until the Apple push certificate expires.
export const useApnsDaysLeft = (enabled: boolean) =>
  useQuery({
    queryKey: ['apns'],
    queryFn: async () => {
      const res = await api<{ renew_date: string }>('GET', '/apns')
      return Math.ceil((new Date(res.renew_date).getTime() - Date.now()) / (24 * 60 * 60_000))
    },
    enabled,
    retry: false,
  })

// The Apple push certificate. Fleet answers 400 when Apple MDM is off: that is "no certificate", not an error.
export type Apns = { common_name: string; serial_number: string; issuer: string; renew_date: string }
export const useApns = () =>
  useQuery({
    queryKey: ['apns', 'details'],
    queryFn: async () => {
      try {
        return await api<Apns>('GET', '/apns')
      } catch (e) {
        if (e instanceof ApiError && e.status === 400) return null
        throw e
      }
    },
    retry: false,
  })

// --- Our fork's endpoints (/custom/...) -------------------------------------

export type Group = { id: number; name: string; description: string; host_count: number; policy_count: number; has_enroll_secret?: boolean }
export const readGroups = async () => (await api<{ groups: Group[] | null }>('GET', '/custom/groups')).groups ?? []
export const useGroups = () => useQuery({ queryKey: ['groups'], queryFn: readGroups })

export type GroupAssignments = { host_groups: Record<string, number>; policy_groups: Record<string, number[]> }
export const readGroupAssignments = () => api<GroupAssignments>('GET', '/custom/groups/assignments')
export const useGroupAssignments = () => useQuery({ queryKey: ['groups', 'assignments'], queryFn: readGroupAssignments })

export type GroupEnrollSecret = { id: string; secret: string; created_at: string; group_id: number | null }
export const useEnrollSecrets = (enabled = true) =>
  useQuery({ queryKey: ['enroll_secrets'], enabled, queryFn: async () => (await api<{ enroll_secrets: GroupEnrollSecret[] | null }>('GET', '/custom/groups/enroll_secrets')).enroll_secrets ?? [] })

export type PolicyAutomation = {
  policy_id: number; action: 'check' | 'notify' | 'script'; script_windows: string; script_macos: string
  attempts: number; wait_minutes: number; when_exhausted: 'notify' | 'nothing'; paused: boolean
}
export type AutomationOverview = { enabled: boolean; policies: Record<string, PolicyAutomation>; scripts: { value: string; name: string; platform: string; builtin: boolean }[] }
export const useAutomation = () => useQuery({ queryKey: ['automation'], queryFn: () => api<AutomationOverview>('GET', '/custom/automation') })

export type CatalogApp = {
  id: number; name: string; platform: 'windows' | 'darwin'; kind: string; version: string; file_name: string; size: number
  all_groups: boolean; group_ids: number[]; url: string; has_file: boolean; link_problem?: string
  sha256: string; install_args: string; signer: string; url_signer: string; uploaded_by: string; uploaded_at: string
  link_checked_at?: string; link_problem_at?: string; remove_old?: boolean; description?: string
  // Versions. current_version is empty unless version_state is 'verified': 'not_verified' = the link could not be
  // checked, 'unknown' = the installer names no version.
  software_title_id: number; software_title_manual: boolean; software_title_name: string
  current_version: string; version_state: 'verified' | 'not_verified' | 'unknown'
  link_check_problem: string; link_rechecked_at?: string | null; fleet_updates: boolean; required?: boolean; hidden?: boolean
  versions: { version: string; devices: number; behind: boolean }[] | null; devices_installed: number; devices_behind: number
}
export const readApps = () => api<{ apps: CatalogApp[] | null; groups: { id: number; name: string }[] | null; ready: boolean }>('GET', '/custom/apps')
export const useApps = (enabled = true) => useQuery({ queryKey: ['apps'], enabled, queryFn: readApps })

// What to show as an app's current version.
// (A Fleet server from before versions has no state: then it is the version IT gave.)
export const currentVersionText = (a: Pick<CatalogApp, 'current_version' | 'version_state'> & { version?: string }) =>
  a.version_state === 'verified' ? a.current_version : a.version_state === 'not_verified' ? 'Not verified' : a.version_state ? 'Not known' : a.version ?? ''

// The devices that have the app, from Fleet's software inventory (about hourly).
export type AppDevice = { host_id: number; name: string; version: string; behind: boolean; behind_since?: string; installing: boolean }
export const readAppDevices = async (appId: number) => (await api<{ devices: AppDevice[] | null }>('GET', `/custom/apps/${appId}/devices`)).devices ?? []
export const useAppDevices = (appId: number, enabled = true) => useQuery({ queryKey: ['apps', appId, 'devices'], enabled, queryFn: () => readAppDevices(appId) })

// The catalog's apps one device is offered or has.
export type HostApp = {
  id: number; name: string; current_version: string; version_state: CatalogApp['version_state']; installed_version: string
  installed: boolean; behind: boolean; offered: boolean; fleet_updates: boolean; required?: boolean; installing: boolean
}
export const readHostApps = async (hostId: number) => (await api<{ apps: HostApp[] | null }>('GET', `/custom/hosts/${hostId}/apps`)).apps ?? []
export const useHostApps = (hostId: number) => useQuery({ queryKey: ['host', hostId, 'apps'], queryFn: () => readHostApps(hostId) })

// Every entry of Fleet's software list, to pick the one an app points to. Read page by page.
export const useAllSoftwareTitles = (enabled = true) =>
  useQuery({
    queryKey: ['software', 'all_titles'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const all: SoftwareTitle[] = []
      for (let page = 0; page < 50; page += 1) {
        const res = await api<{ software_titles: SoftwareTitle[] | null; count: number }>('GET', withQuery('/software/titles', { page, per_page: 200, order_key: 'name', order_direction: 'asc' }))
        all.push(...(res.software_titles ?? []))
        if (!res.software_titles?.length || all.length >= res.count) break
      }
      return all
    },
  })

export type RecoveryKeyStatus = { host_id: number; configured: boolean; keys: { recovery_key_id: string; stored_at: string; confirmed: boolean }[] | null; busy: boolean }
export const useRecoveryKey = (hostId: number, enabled: boolean) =>
  useQuery({ queryKey: ['host', hostId, 'recovery_key'], queryFn: () => api<RecoveryKeyStatus>('GET', `/custom/hosts/${hostId}/recovery_key`), enabled, retry: false })

// Every call is recorded on the server as a view of the key, with the user's name.
export const revealRecoveryKey = (hostId: number) =>
  api<{ keys: { recovery_key_id: string; recovery_password: string }[] | null }>('POST', `/custom/hosts/${hostId}/recovery_key/reveal`)

export type ArchivedKey = { id: number; host_name: string; computer: string; hostname: string; hardware_serial: string; recovery_key_id: string; stored_at: string; last_viewed_at?: string }
export const useKeyArchive = (query: string) =>
  useQuery({ queryKey: ['key_archive', query], queryFn: async () => (await api<{ keys: ArchivedKey[] | null }>('GET', withQuery('/custom/recovery_keys/archive', { query }))).keys ?? [] })

type Lock = { status: 'pending' | 'locked' | 'failed' | 'canceled' | 'unclear'; picked_up_at?: string; unlocked_at?: string; not_restarted?: boolean; can_withdraw?: boolean }
type Erase = { status: 'pending' | 'accepted' | 'failed' | 'canceled' | 'unclear'; picked_up_at?: string; outcome?: string; can_withdraw?: boolean }
export const useLockStatus = (hostId: number, enabled: boolean) =>
  useQuery({ queryKey: ['host', hostId, 'lock'], queryFn: () => api<{ can_lock: boolean; name: string; latest: Lock | null; key_problem?: string }>('GET', `/custom/hosts/${hostId}/lock`), enabled, retry: false })
export const useEraseStatus = (hostId: number, enabled: boolean) =>
  useQuery({ queryKey: ['host', hostId, 'erase'], queryFn: () => api<{ can_erase: boolean; name: string; latest: Erase | null }>('GET', `/custom/hosts/${hostId}/erase`), enabled, retry: false })

// The marker next to a device's name, as the fork's host page shows it, and what clicking it does.
export type MarkerAction = 'withdraw_lock' | 'withdraw_erase' | 'dismiss_erase' | null
export function markerOf(lock?: Lock | null, erase?: Erase | null): { label: string; color: 'yellow' | 'red'; action: MarkerAction } | null {
  if (erase?.status === 'pending') return { label: erase.picked_up_at ? 'Erase picked up' : 'Erase pending', color: 'yellow', action: erase.can_withdraw ? 'withdraw_erase' : null }
  if (erase?.status === 'unclear') return { label: 'Erase not confirmed', color: 'yellow', action: null }
  if (erase?.status === 'accepted' && erase.outcome !== 'returned' && erase.outcome !== 'dismissed') {
    return erase.outcome === 'still_there'
      ? { label: 'Erase did not go through', color: 'yellow', action: 'dismiss_erase' }
      : { label: 'Erase accepted', color: 'red', action: null }
  }
  if (lock?.status === 'pending') return { label: lock.picked_up_at ? 'Lock picked up' : 'Lock pending', color: 'yellow', action: lock.can_withdraw ? 'withdraw_lock' : null }
  const locked = !!lock && (lock.status === 'locked' || lock.status === 'unclear') && !lock.unlocked_at
  if (!locked) return null
  if (lock.status === 'unclear') return { label: 'Lock not confirmed', color: 'yellow', action: null }
  if (lock.not_restarted) return { label: 'Locked, not restarted', color: 'yellow', action: null }
  return { label: 'Locked', color: 'red', action: null }
}

export type Notification = {
  id: number; type: string; host_id: number; host_name: string; host_exists: boolean; host_platform?: string; policy_id?: number; policy_name?: string; script_name?: string
  actor?: string; detail?: string; subject?: string; link?: string; created_at: string; closed_at?: string; closed_by?: string; needs_attention: boolean; open: boolean
}
// The server gives the newest 500 of a list at a time. This reads on until there are no more.
async function readOn<T extends { id: number }>(read: (beforeId?: number) => Promise<T[]>) {
  const all = await read()
  for (let part = all; part.length >= 500; all.push(...part)) {
    const oldest = part[part.length - 1].id
    // A server that cannot read on gives the newest 500 again.
    part = (await read(oldest)).filter((r) => r.id < oldest)
  }
  return all
}

const readNotifications = (show: string, type?: string, beforeId?: number) =>
  api<{ notifications: Notification[] | null; open_count: number }>('GET', withQuery('/custom/notifications', { show, type, before_id: beforeId }))
const notificationsQuery = (show: string, type?: string) => ({
  queryKey: ['notifications', show, type ?? ''],
  queryFn: () => readNotifications(show, type),
  refetchInterval: 60_000,
})
export const useNotifications = (show: string, type?: string) => useQuery(notificationsQuery(show, type))

// Several lists as one, newest first. The server gives the newest 500 of each, so asking for each
// kind by itself also finds entries that are older than the last 500 of everything.
export type NotificationLists = { shows: string[]; types: string[] }
const listsOf = ({ shows, types }: NotificationLists): [show: string, type?: string][] => [
  // With many kinds, one list of everything: the page picks them out of it.
  ...shows.flatMap((show) => (types.length && types.length <= 6 ? types : [undefined]).map((type): [string, string?] => [show, type])),
  // Up to custom18 the server left this kind out of its records.
  ...(shows.includes('info') ? [['all', 'agent_back'] as [string, string]] : []),
]
const newestFirst = (lists: (Notification[] | null | undefined)[]) =>
  [...new Map(lists.flatMap((l) => l ?? []).map((n) => [n.id, n])).values()].sort((a, b) => b.id - a.id)

export const allNotifications = async (wanted: NotificationLists) =>
  newestFirst(await Promise.all(listsOf(wanted).map(([show, type]) => readOn(async (before) => (await readNotifications(show, type, before)).notifications ?? []))))

export const useNotificationLists = (wanted: NotificationLists) =>
  useQueries({
    queries: listsOf(wanted).map(([show, type]) => notificationsQuery(show, type)),
    combine: (lists) => ({
      data: newestFirst(lists.map((l) => l.data?.notifications)),
      isPending: lists.some((l) => l.isPending),
      error: lists.find((l) => l.error)?.error ?? null,
    }),
  })
export const useOpenCount = () =>
  useQuery({ queryKey: ['notifications', 'count'], queryFn: async () => (await api<{ open: number }>('GET', '/custom/notifications/count')).open, refetchInterval: 60_000 })

export type ScriptRun = {
  id: number; host_id: number; host_name: string; host_exists: boolean; script: string; script_name: string; source: 'policy' | 'system' | 'user' | 'device'
  policy_id?: number; policy_name?: string; user_email?: string; execution_id: string; queued_at: string; finished_at?: string; exit_code: number | null
}
// Runs canceled in this window: our server notices a canceled run only a few minutes later.
const canceledHere = new Map<string, string>()
export const runCanceled = (executionId: string) => canceledHere.set(executionId, new Date().toISOString())
const withCanceled = (r: ScriptRun) => (!r.finished_at && canceledHere.has(r.execution_id) ? { ...r, finished_at: canceledHere.get(r.execution_id) } : r)

export const useScriptRuns = () =>
  useQuery({ queryKey: ['script_runs'], queryFn: async () => ((await api<{ runs: ScriptRun[] | null }>('GET', '/custom/script_runs')).runs ?? []).map(withCanceled), refetchInterval: 60_000 })

// --- One item, for the detail pages ------------------------------------------

export type ScriptResult = {
  script_contents: string; script_id: number | null; exit_code: number | null; output: string; message: string
  hostname: string; host_timeout: boolean; host_id: number; execution_id: string; runtime: number; created_at: string
}
export const readScriptResult = (executionId: string) => api<ScriptResult>('GET', `/scripts/results/${encodeURIComponent(executionId)}`)
export const useScriptResult = (executionId: string, enabled = true) =>
  useQuery({ queryKey: ['script_result', executionId], enabled, queryFn: () => readScriptResult(executionId) })
export const hasAnswered = (r?: Pick<ScriptResult, 'exit_code' | 'host_timeout'>) => !!r && (r.exit_code !== null || r.host_timeout)
// Fleet has no result for a run any more once it is canceled.
export const isGone = (error: unknown) => error instanceof ApiError && error.status === 404
// Several runs, each asked about until its device has answered: every 3 seconds, less often the more there are.
export const useScriptResults = (executionIds: string[]) =>
  useQueries({
    queries: executionIds.map((id) => ({
      queryKey: ['script_result', id],
      queryFn: () => readScriptResult(id),
      refetchInterval: (q: { state: { data?: ScriptResult; error: unknown } }) => (hasAnswered(q.state.data) || isGone(q.state.error) ? false : Math.max(3000, executionIds.length * 200)),
    })),
  })
// The scripts built into our server say so in their first lines.
export const isBuiltInScript = (text: string) => /^# (CUSTOM: |.*requested from Fleet \(Actions)/im.test(text)

// Scripts that ran on a device, were canceled, or still wait for it. Fleet keeps each as an activity. A canceled run
// has no page to open; who had asked for it is known since our server keeps it (StartedRun).
export type HostScriptActivity = {
  id: string; execution_id: string; script_name: string; created_at: string; actor: string | null; policy_name: string | null; waiting: boolean; canceled: boolean
  started?: StartedRun
  saved: boolean // a script saved in Fleet: only those have a name while they wait, a built-in one (a lock, say) has none
}
type RanScriptActivity = {
  id?: number; created_at: string; actor_full_name?: string | null; actor_email?: string | null; type: string
  details?: { script_execution_id?: string; script_name?: string; policy_name?: string | null; started?: StartedRun } | null
}
export const useHostScriptActivities = (hostId: number) =>
  useQuery({
    queryKey: ['host', hostId, 'script_activities'],
    queryFn: async () => {
      const [past, upcoming] = await Promise.all([
        api<{ activities: RanScriptActivity[] | null }>('GET', withQuery(`/hosts/${hostId}/activities`, { page: 0, per_page: 100 })),
        api<{ activities: RanScriptActivity[] | null }>('GET', withQuery(`/hosts/${hostId}/activities/upcoming`, { page: 0, per_page: 100 })),
      ])
      const pick = (list: RanScriptActivity[] | null, waiting: boolean): HostScriptActivity[] =>
        (list ?? [])
          .filter((a) => (a.type === 'ran_script' && a.details?.script_execution_id) || a.type === 'canceled_run_script')
          .map((a) => {
            const canceled = a.type === 'canceled_run_script'
            const started = a.details?.started
            return {
              id: a.details?.script_execution_id ?? `canceled-${a.id}`,
              execution_id: a.details?.script_execution_id ?? '',
              script_name: a.details?.script_name || 'Script',
              saved: !!a.details?.script_name,
              created_at: a.created_at,
              // Of a canceled run the actor is who canceled it.
              actor: (canceled ? started && (started.by_fleet ? 'Fleet' : started.name || started.email) : a.actor_full_name || a.actor_email) || null,
              policy_name: (canceled ? started?.policy_name : a.details?.policy_name) || null,
              waiting,
              canceled,
              started,
            }
          })
      return [...pick(upcoming.activities, true), ...pick(past.activities, false)]
    },
    enabled: hostId > 0,
    refetchInterval: (q) => (q.state.data?.some((a) => a.waiting) ? 10_000 : 60_000),
  })

// A script run on several devices at once. Fleet keeps the run as one, with a result per device.
export type ScriptBatch = {
  batch_execution_id: string; script_id: number; script_name: string; created_at: string; canceled: boolean
  targeted_host_count: number; ran_host_count: number; errored_host_count: number; pending_host_count: number; canceled_host_count: number; incompatible_host_count: number
}
export type BatchStatus = 'pending' | 'ran' | 'errored' | 'canceled' | 'incompatible'
export type BatchDevice = {
  id: number; display_name: string; script_status: BatchStatus; script_output_preview?: string; script_executed_at?: string
  script_execution_id: string // empty while the device has something else to do first, and where the script never went
}
export const useScriptBatches = () =>
  useQuery({
    queryKey: ['script_batches'],
    queryFn: async () => (await api<{ batch_executions: ScriptBatch[] | null }>('GET', withQuery('/scripts/batch', { team_id: 0, per_page: 500 }))).batch_executions ?? [],
    refetchInterval: 60_000,
  })
// The run's id while it is queued behind something else on the device; undefined once it is canceled or the device is gone.
export const queuedBatchRun = async (hostId: number, batchId: string) => {
  try {
    const queue = await api<{ activities: { details?: { batch_execution_id?: string | null; script_execution_id?: string } | null }[] | null }>('GET', withQuery(`/hosts/${hostId}/activities/upcoming`, { page: 0, per_page: 1000 }))
    return queue.activities?.find((a) => a.details?.batch_execution_id === batchId)?.details?.script_execution_id
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return undefined
    throw e
  }
}
export const useScriptBatch = (id: string) =>
  useQuery({
    queryKey: ['script_batches', id],
    queryFn: async () => {
      const read = async (status: BatchStatus) =>
        (await api<{ hosts: BatchDevice[] | null }>('GET', withQuery(`/scripts/batch/${encodeURIComponent(id)}/host_results`, { status, per_page: 5000 }))).hosts ?? []
      const batch = await api<ScriptBatch>('GET', `/scripts/batch/${encodeURIComponent(id)}`)
      // Fleet lists one status at a time. The waiting ones first: a device that answers in between is then found again.
      const pending = await read('pending')
      // Canceled on the device's own page before its turn came, Fleet still lists it as waiting here.
      const waiting = await Promise.all(pending.map(async (d) => (d.script_execution_id || (await queuedBatchRun(d.id, id)) ? d : { ...d, script_status: 'canceled' as const })))
      const rest = await Promise.all((['ran', 'errored', 'canceled', 'incompatible'] as const).map(read))
      const devices = new Map([...waiting, ...rest.flat()].map((d) => [d.id, d]))
      return { batch, devices: [...devices.values()] }
    },
    staleTime: 0,
    refetchInterval: (q) => (q.state.data?.devices.some((d) => d.script_status === 'pending') ? 10_000 : false),
  })
// Which devices a script is for, by its name's ending: Fleet's own rule.
export const scriptRunsOn = (scriptName: string, platform: string) =>
  /\.ps1$/i.test(scriptName) ? isWindows(platform) : !isWindows(platform) && !['ios', 'ipados', 'android', 'chrome'].includes(platform)

export type GroupDetail = Group & {
  policy_ids: number[] | null
  hosts: { id: number; display_name: string; hostname: string; platform: string; hardware_serial: string }[] | null
}
export const useGroup = (id: number) =>
  useQuery({ queryKey: ['groups', id], queryFn: async () => (await api<{ group: GroupDetail }>('GET', `/custom/groups/${id}`)).group })

export type PolicyDetails = Policy & {
  query: string; description: string; resolution?: string | null; author_name: string; author_email: string; created_at: string; updated_at: string
}
export const usePolicy = (id: number) =>
  useQuery({ queryKey: ['policies', id], queryFn: async () => (await api<{ policy: PolicyDetails }>('GET', `/policies/${id}`)).policy })

// Fleet policies that are built-in ones now: their name and query cannot be changed.
export type BuiltinPolicy = { key: string; name: string; platform: string; description: string; query: string; on_failure: string; policy_id?: number }
export type BuiltinSet = { key: string; name: string; description: string; enabled: boolean; updated_by?: string; updated_at?: string; policies: BuiltinPolicy[] | null }
// Our fork's fixed sets of policies, each turned on or off as a whole.
export const useBuiltinSets = () =>
  useQuery({ queryKey: ['builtin_policies', 'sets'], queryFn: () => api<{ sets: BuiltinSet[] | null; can_edit: boolean }>('GET', '/custom/builtin_policies'), staleTime: 0 })
export const useBuiltinPolicyIds = () =>
  // Read fresh each time: a set may have been switched in Fleet's own app.
  useQuery({ queryKey: ['builtin_policies'], queryFn: async () => (await api<{ policy_ids: number[] | null }>('GET', '/custom/builtin_policies')).policy_ids ?? [], staleTime: 0 })

export const usePolicyRuns = (policyId: number) =>
  useQuery({
    queryKey: ['script_runs', 'policy', policyId],
    queryFn: async () => ((await api<{ runs: ScriptRun[] | null }>('GET', withQuery('/custom/script_runs', { policy_id: policyId }))).runs ?? []).map(withCanceled),
  })

export const useScript = (id: number) =>
  useQuery({ queryKey: ['scripts', id], queryFn: () => api<Script>('GET', `/scripts/${id}`) })
export const useScriptContents = (id: number) =>
  useQuery({ queryKey: ['scripts', id, 'contents'], queryFn: () => apiText(withQuery(`/scripts/${id}`, { alt: 'media' })) })

export type FleetUserDetails = FleetUser & {
  created_at: string; updated_at: string; mfa_enabled?: boolean; force_password_reset: boolean; gravatar_url?: string
}
export const useUser = (id: number) =>
  useQuery({ queryKey: ['users', id], queryFn: async () => (await api<{ user: FleetUserDetails }>('GET', `/users/${id}`)).user })

// Agent protection (Windows): our fork puts a removed agent back over MDM.
export type AgentProtection = {
  enabled: boolean
  windows_mdm: boolean // false: Windows MDM is off on the server, nothing can be sent
  can_store_files: boolean // false: the server has no folder for installer files
  installer: { file_name: string; size: number; sha256: string; version: string; uploaded_by: string; uploaded_at: string } | null
  watching: number
  reinstalling: number
  paused: number
}
export const useAgentProtection = () =>
  useQuery({ queryKey: ['agent_protection'], queryFn: () => api<AgentProtection>('GET', '/custom/agent_protection'), staleTime: 0 })

// Configuration profiles: files that set up macOS or Windows over MDM. In Fleet free one goes to every device of its platform.
export type Profile = {
  profile_uuid: string; name: string; description: string; platform: string; identifier?: string; scope?: string; created_at: string; updated_at: string
}
export const useMdmOn = () => {
  const config = useConfig()
  const mdm = config.data?.mdm as { enabled_and_configured?: boolean; windows_enabled_and_configured?: boolean } | undefined
  return { apple: !!mdm?.enabled_and_configured, windows: !!mdm?.windows_enabled_and_configured, loading: config.isPending, error: config.error }
}
export const useProfiles = (enabled: boolean) =>
  useQuery({
    queryKey: ['profiles'],
    enabled,
    queryFn: async () => (await api<{ profiles: Profile[] | null }>('GET', withQuery('/configuration_profiles', { per_page: 1000 }))).profiles ?? [],
  })
export const useProfile = (uuid: string) => useQuery({ queryKey: ['profiles', uuid], queryFn: () => api<Profile>('GET', `/configuration_profiles/${encodeURIComponent(uuid)}`) })
// Always text: Fleet refuses signed files.
export const useProfileText = (uuid: string) =>
  useQuery({ queryKey: ['profiles', uuid, 'text'], queryFn: () => apiText(withQuery(`/configuration_profiles/${encodeURIComponent(uuid)}`, { alt: 'media' })) })
export type ProfileStatus = { verified: number; verifying: number; pending: number; failed: number }
export const useProfileStatus = (uuid: string) =>
  useQuery({
    queryKey: ['profiles', uuid, 'status'],
    queryFn: () => api<ProfileStatus>('GET', `/configuration_profiles/${encodeURIComponent(uuid)}/status`),
    staleTime: 0,
    refetchInterval: 30_000,
  })
export type ProfileFailure = { id: number; name: string; reason: string }
export const PROFILE_FAILURES_SHOWN = 20
// The devices a profile failed on, each with what the device said.
export const useProfileFailures = (uuid: string, enabled: boolean) =>
  useQuery({
    queryKey: ['profiles', uuid, 'failures'],
    enabled,
    staleTime: 0,
    refetchInterval: 30_000,
    queryFn: async (): Promise<ProfileFailure[]> => {
      const { hosts } = await api<{ hosts: Host[] | null }>('GET', withQuery('/hosts', { profile_uuid: uuid, profile_status: 'failed', per_page: PROFILE_FAILURES_SHOWN, order_key: 'display_name' }))
      return Promise.all(
        (hosts ?? []).map(async (h) => {
          const { host } = await api<{ host: { mdm?: { profiles?: { profile_uuid: string; detail: string }[] | null } | null } }>('GET', `/hosts/${h.id}`)
          return { id: h.id, name: h.display_name, reason: host.mdm?.profiles?.find((p) => p.profile_uuid === uuid)?.detail ?? '' }
        }),
      )
    },
  })

export type HostAgentProtection = {
  applies: boolean
  enabled: boolean
  paused: boolean
  paused_by?: string
  state: 'ok' | 'watching' | 'reinstalling' | 'not_back'
  attempts: number
  mdm_seen_at: string | null
  agent_seen_at: string | null
}
export const useHostAgentProtection = (hostId: number, enabled: boolean) =>
  useQuery({ queryKey: ['host', hostId, 'agent_protection'], queryFn: () => api<HostAgentProtection>('GET', `/custom/hosts/${hostId}/agent_protection`), enabled, retry: false, staleTime: 0 })
