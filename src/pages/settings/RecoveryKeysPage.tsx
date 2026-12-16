import { useState } from 'react'
import { ModalPresence } from '../../components/Modal'
import { getRouteApi } from '@tanstack/react-router'
import { Eye } from 'lucide-react'
import type { ColumnDef } from '../../components/DataList'
import ListPage from '../../components/ListPage'
import { formatDateTime, formatRelative } from '../../utils/format'
import type { ListSearch } from '../../utils/listSearch'
import { useKeyArchive } from '../../api/fleet'
import { clientList } from '../../utils/clientList'
import ArchivedKeyDialog from './ArchivedKeyDialog'

const route = getRouteApi('/settings/recovery-keys')

export type ArchivedKey = {
  id: number
  device: string
  serial: string
  key_id: string
  stored_at: string
  last_shown_at: string | null
}

const columns: ColumnDef<ArchivedKey>[] = [
  { key: 'device', label: 'Device', width: 'minmax(180px, 1.5fr)' },
  { key: 'serial', label: 'Serial number', width: 'minmax(140px, 1fr)' },
  { key: 'key_id', label: 'Key ID', width: 'minmax(200px, 1.5fr)', render: (k) => <span className="font-mono text-[13px]">{k.key_id}</span>, exportValue: (k) => k.key_id },
  { key: 'stored_at', label: 'Stored in Fleet', width: 'minmax(130px, 1fr)', format: 'relative' },
  {
    key: 'last_shown_at', label: 'Last shown', width: 'minmax(120px, 1fr)', format: 'relative',
    render: (k) => (k.last_shown_at ? <span title={formatDateTime(k.last_shown_at)}>{formatRelative(k.last_shown_at)}</span> : <span className="text-text-3">Never</span>),
    exportValue: (k) => k.last_shown_at ?? 'Never',
  },
]

// Our fork's archive (admins only). Showing a key first asks to compare the key ID on the device's recovery screen,
// is recorded with the admin's name under Notifications, and hides the key again after 60 seconds.
export default function RecoveryKeysPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  // The server searches by serial number, name or key ID.
  const archive = useKeyArchive(search.q ?? '')
  const [showing, setShowing] = useState<ArchivedKey | null>(null)
  const all: ArchivedKey[] = (archive.data ?? []).map((k) => ({
    id: k.id,
    device: k.host_name || k.computer || k.hostname || `Device ${k.id}`,
    serial: k.hardware_serial,
    key_id: k.recovery_key_id,
    stored_at: k.stored_at,
    last_shown_at: k.last_viewed_at ?? null,
  }))
  const { rows, total } = clientList(all, { ...search, q: undefined }, () => [])

  return (
    <>
    <ListPage
      title="Recovery key archive"
      parent={{ label: 'Settings', to: '/settings' }}
      noExport
      exportName="recovery-keys.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={total}
      loading={archive.isPending}
      error={archive.error}
      noun="keys"
      emptyHint="When a device with a stored recovery key is deleted from Fleet, its key is kept here."
      onRowClick={setShowing}
      rowActions={(k) => [{ label: 'Show key', icon: Eye, onSelect: () => setShowing(k) }]}
    />
    <ModalPresence>{showing && <ArchivedKeyDialog id={showing.id} device={showing.device} keyId={showing.key_id} onClose={() => setShowing(null)} />}</ModalPresence>
    </>
  )
}
