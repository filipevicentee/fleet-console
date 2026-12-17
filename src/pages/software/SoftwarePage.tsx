import { getRouteApi } from '@tanstack/react-router'
import { platformLabel, useOsVersions, useSoftwareTitles, useVulnerabilities, type OsVersionSummary, type SoftwareTitle, type Vulnerability } from '../../api/fleet'
import type { ColumnDef } from '../../components/DataList'
import Dropdown from '../../components/Dropdown'
import ListPage from '../../components/ListPage'
import SegmentedControl from '../../components/SegmentedControl'
import { PAGE_SIZES } from '../../utils/pagination'
import { softwareSource } from '../../utils/software'
import type { SoftwareSearch } from './softwareSearch'

const route = getRouteApi('/software/')

type SoftwareRow = SoftwareTitle & { title: string; type: string; version_list: string; cves: number }

const softwareColumns: ColumnDef<SoftwareRow>[] = [
  { key: 'title', label: 'Name', width: 'minmax(220px, 2fr)' },
  { key: 'version_list', label: 'Versions', width: 'minmax(140px, 1.2fr)' },
  { key: 'type', label: 'Type', width: 'minmax(130px, 1fr)' },
  {
    key: 'cves',
    label: 'Vulnerabilities',
    width: '130px',
    render: (s) => (s.cves ? <span className="text-destructive">{s.cves}</span> : <span className="text-text-3">0</span>),
    exportValue: (s) => String(s.cves),
  },
  { key: 'hosts_count', label: 'Devices', width: '100px' },
]

const vulnColumns: ColumnDef<Vulnerability>[] = [
  {
    key: 'cve',
    label: 'Vulnerability',
    width: 'minmax(200px, 2fr)',
    render: (v) => <span className="font-mono text-[13px]">{v.cve}</span>,
    exportValue: (v) => v.cve,
  },
  { key: 'hosts_count', label: 'Devices', width: '120px' },
  { key: 'created_at', label: 'Detected', width: 'minmax(140px, 1fr)', format: 'relative' },
]

type OsRow = OsVersionSummary & { platform_label: string }
const osColumns: ColumnDef<OsRow>[] = [
  { key: 'name', label: 'Name', width: 'minmax(240px, 2fr)' },
  { key: 'platform_label', label: 'Platform', width: 'minmax(120px, 1fr)' },
  {
    key: 'vulnerabilities_count',
    label: 'Vulnerabilities',
    width: '130px',
    render: (o) => (o.vulnerabilities_count ? <span className="text-destructive">{o.vulnerabilities_count}</span> : <span className="text-text-3">0</span>),
    exportValue: (o) => String(o.vulnerabilities_count),
  },
  { key: 'hosts_count', label: 'Devices', width: '100px' },
]

// Fleet's software inventory and the vulnerabilities found in it, across every device.
export default function SoftwarePage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: Partial<SoftwareSearch>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const tab = search.tab ?? 'software'
  const software = useSoftwareTitles(search, !!search.vulnerable, tab === 'software')
  const vulns = useVulnerabilities(search, tab === 'vulnerabilities')
  const osVersions = useOsVersions(tab === 'os')

  const tabs = (
    <div className="w-104">
      <SegmentedControl
        label="Show"
        value={tab}
        onChange={(t) => setSearch({ tab: t === 'software' ? undefined : t, page: undefined, q: undefined, vulnerable: undefined })}
        options={[{ value: 'software', label: 'Software' }, { value: 'vulnerabilities', label: 'Vulnerabilities' }, { value: 'os', label: 'Operating systems' }]}
      />
    </div>
  )

  if (tab === 'os') {
    const { page = 1, perPage = PAGE_SIZES[0], q = '' } = search
    const needle = q.trim().toLowerCase()
    const all: OsRow[] = (osVersions.data ?? [])
      .map((o) => ({ ...o, platform_label: platformLabel(o.platform) }))
      .filter((o) => !needle || `${o.name} ${o.platform_label}`.toLowerCase().includes(needle))
    return (
      <ListPage
        title="Software"
        toolbar={tabs}
        selectable={false}
        exportName="operating-systems.csv"
        search={search}
        setSearch={setSearch}
        columns={osColumns}
        rows={all.slice((page - 1) * perPage, page * perPage)}
        total={all.length}
        loading={osVersions.isPending}
        error={osVersions.error}
        getId={(o) => o.os_version_id}
        onRowClick={(o) => navigate({ to: '/software/os/$id', params: { id: String(o.os_version_id) } })}
        noun="operating systems"
        emptyHint="Operating systems show here once devices report them. Fleet counts them once an hour."
      />
    )
  }

  if (tab === 'vulnerabilities') {
    return (
      <ListPage
        title="Software"
        toolbar={tabs}
        selectable={false}
        exportName="vulnerabilities.csv"
        search={search}
        setSearch={setSearch}
        columns={vulnColumns}
        rows={vulns.data?.vulnerabilities ?? []}
        total={vulns.data?.count ?? 0}
        loading={vulns.isPending}
        error={vulns.error}
        getId={(v) => v.cve}
        onRowClick={(v) => navigate({ to: '/software/vulnerabilities/$cve', params: { cve: v.cve } })}
        noun="vulnerabilities"
        emptyHint="Fleet lists the vulnerabilities it finds in the devices' software here. It checks once an hour."
      />
    )
  }

  const rows: SoftwareRow[] = (software.data?.software_titles ?? []).map((s) => {
    const versions = s.versions ?? []
    return {
      ...s,
      title: s.display_name || s.name,
      type: softwareSource(s.source),
      version_list: versions.length > 2 ? `${versions.length} versions` : versions.map((v) => v.version).join(', '),
      cves: new Set(versions.flatMap((v) => v.vulnerabilities ?? [])).size,
    }
  })
  return (
    <ListPage
      title="Software"
      toolbar={
        <div className="flex flex-wrap items-center gap-3">
          {tabs}
          <div className="w-52">
            <Dropdown
              options={[{ value: '', label: 'All software' }, { value: 'vulnerable', label: 'Vulnerable only' }]}
              value={search.vulnerable ? 'vulnerable' : ''}
              onChange={(v) => setSearch({ vulnerable: v ? true : undefined, page: undefined })}
            />
          </div>
        </div>
      }
      selectable={false}
      exportName="software.csv"
      search={search}
      setSearch={setSearch}
      columns={softwareColumns}
      rows={rows}
      total={software.data?.count ?? 0}
      loading={software.isPending}
      error={software.error}
      noun="software"
      onRowClick={(s) => navigate({ to: '/software/titles/$id', params: { id: String(s.id) } })}
      emptyHint="Software shows here once devices report it. Fleet counts it once an hour."
    />
  )
}
