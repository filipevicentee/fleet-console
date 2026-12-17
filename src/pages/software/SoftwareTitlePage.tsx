import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { useHosts, usedBy, useSoftwareTitle, type Host } from '../../api/fleet'
import Badge from '../../components/Badge'
import Card from '../../components/Card'
import DataList, { type ColumnDef } from '../../components/DataList'
import { DetailHeader, DetailState, Facts } from '../../components/Detail'
import Dropdown from '../../components/Dropdown'
import { formatDateTime, formatRelative } from '../../utils/format'
import { PAGE_SIZES } from '../../utils/pagination'
import { softwareSource } from '../../utils/software'

const route = getRouteApi('/software/titles/$id')

type VersionRow = { id: number; version: string; hosts_count: number; cves: string[] }
const versionColumns: ColumnDef<VersionRow>[] = [
  { key: 'version', label: 'Version', width: 'minmax(160px, 1fr)' },
  {
    key: 'cves',
    label: 'Vulnerabilities',
    width: '130px',
    render: (v) => (v.cves.length ? <span className="text-destructive">{v.cves.length}</span> : <span className="text-text-3">0</span>),
    exportValue: (v) => v.cves.join(' '),
  },
  { key: 'hosts_count', label: 'Devices', width: '100px' },
]

type CveRow = { cve: string; versions: string }
const cveColumns: ColumnDef<CveRow>[] = [
  { key: 'cve', label: 'Vulnerability', width: 'minmax(200px, 1fr)', render: (c) => <span className="font-mono text-[13px]">{c.cve}</span>, exportValue: (c) => c.cve },
  { key: 'versions', label: 'In versions', width: 'minmax(200px, 2fr)' },
]

type DeviceRow = Host & { used_by: string | null }
const deviceColumns: ColumnDef<DeviceRow>[] = [
  { key: 'display_name', label: 'Host Name', width: 'minmax(200px, 2fr)' },
  { key: 'used_by', label: 'User', width: 'minmax(200px, 1.5fr)' },
  { key: 'seen_time', label: 'Last Contact', width: '140px', format: 'relative' },
]

// One software title across every device: its versions, their vulnerabilities and who has it.
export default function SoftwareTitlePage() {
  const { id } = route.useParams()
  const titleId = Number(id)
  const navigate = route.useNavigate()
  const title = useSoftwareTitle(titleId)
  const [version, setVersion] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const devices = useHosts({ page, perPage: per }, version ? { software_version_id: version } : { software_title_id: titleId })
  const crumb = { label: 'Software', to: '/software' as const }
  if (!title.data) return <DetailState crumb={crumb} query={title} noun="software" />

  const t = title.data
  const versions: VersionRow[] = (t.versions ?? [])
    .map((v) => ({ id: v.id, version: v.version, hosts_count: v.hosts_count ?? 0, cves: v.vulnerabilities ?? [] }))
    .sort((a, b) => b.hosts_count - a.hosts_count)
  const byCve = new Map<string, string[]>()
  for (const v of versions) for (const c of v.cves) byCve.set(c, [...(byCve.get(c) ?? []), v.version])
  const cves: CveRow[] = [...byCve].map(([cve, vs]) => ({ cve, versions: vs.join(', ') })).sort((a, b) => b.cve.localeCompare(a.cve))
  const rows: DeviceRow[] = (devices.data?.hosts ?? []).map((h) => ({ ...h, used_by: usedBy(h.device_mapping) }))
  const pick = (v: number | null) => {
    setVersion(v)
    setPage(1)
  }

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={t.display_name || t.name}
        badges={cves.length > 0 && <Badge color="red">{cves.length} vulnerabilit{cves.length === 1 ? 'y' : 'ies'}</Badge>}
        subtitle={t.counts_updated_at && <>Counts updated <span title={formatDateTime(t.counts_updated_at)}>{formatRelative(t.counts_updated_at)}</span></>}
      />
      <Facts
        items={[
          ['Type', softwareSource(t.source)],
          ['Devices', t.hosts_count],
          ['Versions', versions.length],
          ...(t.extension_for ? [['Extension for', t.extension_for] as [string, string]] : []),
        ]}
      />
      <Card title="Versions">
        <DataList
          rows={versions}
          columns={versionColumns}
          getId={(v) => v.id}
          onRowClick={(v) => pick(v.id === version ? null : v.id)}
          emptyTitle="No versions reported"
        />
      </Card>
      {cves.length > 0 && (
        <Card title={`Vulnerabilities · ${cves.length}`}>
          <DataList rows={cves} columns={cveColumns} getId={(c) => c.cve} onRowClick={(c) => navigate({ to: '/software/vulnerabilities/$cve', params: { cve: c.cve } })} />
        </Card>
      )}
      <Card
        title={devices.data ? `Devices · ${devices.data.count}` : 'Devices'}
        controls={
          versions.length > 1 && (
            <div className="w-48">
              <Dropdown
                options={[{ value: '', label: 'All versions' }, ...versions.map((v) => ({ value: String(v.id), label: v.version }))]}
                value={version ? String(version) : ''}
                onChange={(v) => pick(v ? Number(v) : null)}
              />
            </div>
          )
        }
      >
        <DataList
          rows={rows}
          columns={deviceColumns}
          getId={(h) => h.id}
          loading={devices.isPending}
          onRowClick={(h) => navigate({ to: '/devices/$id', params: { id: String(h.id) } })}
          emptyTitle={devices.error ? 'Could not load from Fleet' : 'No device has it'}
          emptyDescription={devices.error?.message}
          pagination={
            (devices.data?.count ?? 0) > PAGE_SIZES[0]
              ? { page, perPage: per, total: devices.data?.count ?? 0, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } }
              : undefined
          }
        />
      </Card>
    </div>
  )
}
