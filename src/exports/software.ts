import { allSoftwareVersions, allVulnerabilities, readOsVersions, readVulnerability, type SoftwareFilters, type SoftwareVersion } from '../api/fleet'
import { csv, csvTime, type CsvColumn } from '../utils/csv'
import { eachOf } from '../utils/eachOf'
import { softwareSource } from '../utils/software'

const nameOf = (v: SoftwareVersion) => v.display_name || v.name
const newestFirst = (a: string, b: string) => b.localeCompare(a, undefined, { numeric: true })

const versionColumns: CsvColumn<SoftwareVersion>[] = [
  ['Software', nameOf],
  ['Version', (v) => v.version],
  ['Vendor', (v) => v.vendor],
  ['Type', (v) => softwareSource(v.source)],
  ['Devices', (v) => v.hosts_count ?? 0],
  ['Vulnerabilities', (v) => new Set(v.vulnerabilities?.map((c) => c.cve)).size],
]

// A row for every version of every program.
export async function softwareCsv(filters: SoftwareFilters) {
  const versions = await allSoftwareVersions(filters)
  return csv(versionColumns, versions.sort((a, b) => nameOf(a).localeCompare(nameOf(b)) || a.source.localeCompare(b.source) || newestFirst(a.version, b.version)))
}

type Affected = { cve: string; link: string; detected: string; software: string; type: string; installed: string; fixed?: string | null; devices: number }

const affectedColumns: CsvColumn<Affected>[] = [
  ['Vulnerability', (a) => a.cve],
  ['Software', (a) => a.software],
  ['Type', (a) => a.type],
  ['Installed version', (a) => a.installed],
  ['Fixed in', (a) => a.fixed],
  ['Devices', (a) => a.devices],
  ['Detected', (a) => csvTime(a.detected)],
  ['Link', (a) => a.link],
]

// A row for every program and operating system a vulnerability is in, with the version that fixes it. For operating
// systems one list of Fleet's has it all. For programs only the page of a single vulnerability tells (in Fleet's lists
// that is Premium), so Fleet is asked about each of those.
export async function vulnerabilitiesCsv() {
  const [all, systems, programs] = await Promise.all([allVulnerabilities(), readOsVersions(), allSoftwareVersions({ sources: [], vulnerable: true })])
  const inPrograms = new Set(programs.flatMap((v) => v.vulnerabilities?.map((c) => c.cve) ?? []))
  const details = new Map((await eachOf([...inPrograms], readVulnerability)).flatMap((d) => (d ? [[d.vulnerability.cve, d.software ?? []] as const] : [])))
  const inSystems = new Map<string, Pick<Affected, 'software' | 'type' | 'installed' | 'fixed' | 'devices'>[]>()
  for (const o of systems) {
    for (const v of o.vulnerabilities ?? []) {
      const row = { software: o.name_only, type: 'Operating system', installed: o.version, fixed: v.resolved_in_version, devices: o.hosts_count }
      inSystems.set(v.cve, [...(inSystems.get(v.cve) ?? []), row])
    }
  }
  return csv(affectedColumns, all.flatMap(({ cve, details_link: link, created_at: detected, hosts_count }) => {
    const affected = [
      ...(details.get(cve) ?? []).map((s) => ({ software: s.name, type: softwareSource(s.source), installed: s.version, fixed: s.resolved_in_version, devices: s.hosts_count ?? 0 })),
      ...(inSystems.get(cve) ?? []),
    ].sort((a, b) => b.devices - a.devices)
    // Fleet counts the devices first and names what is affected later: until then, only the count.
    return (affected.length ? affected : [{ software: '', type: '', installed: '', fixed: null, devices: hosts_count }]).map((a) => ({ cve, link, detected, ...a }))
  }))
}
