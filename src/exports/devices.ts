import { readFullHosts, readGroupAssignments, readGroups, type FullHost } from '../api/fleet'
import { asDevices, type Device } from '../lists/devices'
import { adminsUnknown, isAdminGroup, localAccounts } from '../utils/accounts'
import { csv, csvTime, type CsvColumn } from '../utils/csv'
import { progress } from '../utils/onboarding'

// What each Export button saves is made here, one file per list: not the columns on screen, but what the list is
// good for in a spreadsheet. The filters decide which rows; what is searched for does not. What the page does not
// have itself is read from Fleet at that moment.

export type FullDevice = Device & FullHost

export async function readDevices(withWhat: Parameters<typeof readFullHosts>[0] = {}): Promise<FullDevice[]> {
  return asDevices(...(await Promise.all([readFullHosts(withWhat), readGroups(), readGroupAssignments()])))
}

// Which device a row is about, the same in every file.
export const deviceColumns = <T,>(device: (row: T) => Device | undefined): CsvColumn<T>[] => [
  ['Device', (r) => device(r)?.display_name],
  ['Serial number', (r) => device(r)?.hardware_serial],
  ['User', (r) => device(r)?.used_by],
  ['Group', (r) => device(r)?.group],
]

const gb = (n: number) => (n ? Math.round(n) : '')
const yesNo = (v?: boolean | null) => (v === true ? 'Yes' : v === false ? 'No' : 'Not known')

function administrators(d: FullDevice) {
  if (!d.users?.length || adminsUnknown(d)) return 'Not known'
  return localAccounts(d).filter((u) => isAdminGroup(u.groupname)).map((u) => u.username).sort().join('; ') || 'None'
}

const columns: CsvColumn<FullDevice>[] = [
  ...deviceColumns<FullDevice>((d) => d),
  ['Hostname', (d) => d.hostname],
  ['Manufacturer', (d) => d.hardware_vendor],
  ['Model', (d) => d.hardware_marketing_name || d.hardware_model],
  ['Processor', (d) => d.cpu_brand],
  ['Memory (GB)', (d) => gb(d.memory / 1024 ** 3)],
  ['Disk size (GB)', (d) => gb(d.gigs_total_disk_space)],
  ['Disk free (GB)', (d) => (d.gigs_total_disk_space ? Math.round(d.gigs_disk_space_available) : '')],
  ['Platform', (d) => d.platform_label],
  ['Operating system', (d) => d.os_version],
  ['Agent', (d) => (d.orbit_version ? `fleetd ${d.orbit_version}` : d.osquery_version && `osquery ${d.osquery_version}`)],
  ['Disk encrypted', (d) => yesNo(d.disk_encryption_enabled)],
  ['MDM', (d) => d.mdm?.enrollment_status ?? 'Off'],
  ['Administrators', administrators],
  ['Failing policies', (d) => (d.policies ?? []).filter((p) => p.response === 'fail').map((p) => p.name).join('; ')],
  ['IP address', (d) => d.primary_ip],
  ['MAC address', (d) => d.primary_mac],
  ['Status', (d) => d.status.charAt(0).toUpperCase() + d.status.slice(1)],
  ['Last contact', (d) => csvTime(d.seen_time)],
  ['Last restart', (d) => csvTime(d.last_restarted_at)],
  ['Enrolled', (d) => csvTime(d.last_enrolled_at)],
]

export async function devicesCsv(wanted: Device[]) {
  const byId = new Map(wanted.map((d) => [d.id, d]))
  const onboarding = (d: FullDevice) => byId.get(d.id)?.onboarding
  const all = (await readDevices({ populate_users: true, populate_policies: true })).filter((d) => byId.has(d.id))
  if (!wanted.some((d) => d.onboarding)) return csv(columns, all)
  return csv([
    ...columns,
    ['Hand-over date', (d) => onboarding(d)?.due_on],
    ['Still open', (d) => { const o = onboarding(d); return o && progress(o).open.join('; ') }],
  ], all)
}
