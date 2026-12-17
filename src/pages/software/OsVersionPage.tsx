import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { platformLabel, useHosts, usedBy, useOsVersion, type Host } from '../../api/fleet'
import Badge from '../../components/Badge'
import Card from '../../components/Card'
import DataList, { type ColumnDef } from '../../components/DataList'
import { DetailHeader, DetailState, Facts } from '../../components/Detail'
import { formatDateTime, formatRelative } from '../../utils/format'
import { PAGE_SIZES } from '../../utils/pagination'

const route = getRouteApi('/software/os/$id')

type CveRow = { cve: string; created_at: string }
const cveColumns: ColumnDef<CveRow>[] = [
  { key: 'cve', label: 'Vulnerability', width: 'minmax(200px, 2fr)', render: (c) => <span className="font-mono text-[13px]">{c.cve}</span>, exportValue: (c) => c.cve },
  { key: 'created_at', label: 'Detected', width: 'minmax(140px, 1fr)', format: 'relative' },
]

type DeviceRow = Host & { used_by: string | null }
const deviceColumns: ColumnDef<DeviceRow>[] = [
  { key: 'display_name', label: 'Host Name', width: 'minmax(200px, 2fr)' },
  { key: 'used_by', label: 'User', width: 'minmax(200px, 1.5fr)' },
  { key: 'seen_time', label: 'Last Contact', width: '140px', format: 'relative' },
]

// One operating system version: its vulnerabilities and the devices running it.
export default function OsVersionPage() {
  const { id } = route.useParams()
  const osId = Number(id)
  const navigate = route.useNavigate()
  const os = useOsVersion(osId)
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const devices = useHosts({ page, perPage: per }, { os_version_id: osId })
  const crumb = { label: 'Software', to: '/software' as const }
  if (!os.data) return <DetailState crumb={crumb} query={os} noun="operating system" />

  const o = os.data.os_version
  const updated = os.data.counts_updated_at
  const cves: CveRow[] = [...(o.vulnerabilities ?? [])].sort((a, b) => b.cve.localeCompare(a.cve))
  const rows: DeviceRow[] = (devices.data?.hosts ?? []).map((h) => ({ ...h, used_by: usedBy(h.device_mapping) }))

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={o.name}
        badges={cves.length > 0 && <Badge color="red">{cves.length} vulnerabilit{cves.length === 1 ? 'y' : 'ies'}</Badge>}
        subtitle={updated && <>Counts updated <span title={formatDateTime(updated)}>{formatRelative(updated)}</span></>}
      />
      <Facts
        items={[
          ['Platform', platformLabel(o.platform)],
          ['Version', o.version],
          ['Devices', o.hosts_count],
        ]}
      />
      {cves.length > 0 && (
        <Card title={`Vulnerabilities · ${cves.length}`}>
          <DataList
            rows={cves}
            columns={cveColumns}
            getId={(c) => c.cve}
            onRowClick={(c) => navigate({ to: '/software/vulnerabilities/$cve', params: { cve: c.cve } })}
          />
        </Card>
      )}
      <Card title={devices.data ? `Devices · ${devices.data.count}` : 'Devices'}>
        <DataList
          rows={rows}
          columns={deviceColumns}
          getId={(h) => h.id}
          loading={devices.isPending}
          onRowClick={(h) => navigate({ to: '/devices/$id', params: { id: String(h.id) } })}
          emptyTitle={devices.error ? 'Could not load from Fleet' : 'No device runs it'}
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
