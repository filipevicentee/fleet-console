import { useState } from 'react'
import { ModalPresence } from '../components/Modal'
import { getRouteApi } from '@tanstack/react-router'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { canEdit, useMe } from '../api/auth'
import { platformLabel, useEnrollSecrets, useGroup, usePolicies, type GroupDetail, type Policy } from '../api/fleet'
import { Button } from '../components/Button'
import Card from '../components/Card'
import DataList, { type ColumnDef } from '../components/DataList'
import { DetailHeader, DetailState, Facts } from '../components/Detail'
import { PAGE_SIZES } from '../utils/pagination'
import { deleteGroup } from '../api/actions'
import { confirmAction } from '../utils/feedback'
import AddDevicesDialog from './device/AddDevicesDialog'

const route = getRouteApi('/groups/$id/')

type GroupHost = NonNullable<GroupDetail['hosts']>[number]

const hostColumns: ColumnDef<GroupHost>[] = [
  { key: 'display_name', label: 'Host Name', width: 'minmax(200px, 2fr)' },
  { key: 'platform', label: 'Platform', width: '120px', render: (h) => platformLabel(h.platform), exportValue: (h) => platformLabel(h.platform) },
  { key: 'hardware_serial', label: 'Serial Number', width: 'minmax(140px, 1fr)' },
]

const policyColumns: ColumnDef<Policy>[] = [
  { key: 'name', label: 'Name', width: 'minmax(220px, 2fr)' },
  { key: 'platform', label: 'Platform', width: 'minmax(120px, 1fr)', render: (p) => (p.platform ? p.platform.split(',').map((x) => platformLabel(x.trim())).join(', ') : 'All') },
  { key: 'failing_host_count', label: 'Failing', width: '100px', render: (p) => <span className={p.failing_host_count ? 'text-destructive' : ''}>{p.failing_host_count}</span> },
]

export default function GroupPage() {
  const { id } = route.useParams()
  const navigate = route.useNavigate()
  const { data: me } = useMe()
  const group = useGroup(Number(id))
  const policies = usePolicies()
  const editable = canEdit(me)
  const secrets = useEnrollSecrets(editable)
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const [adding, setAdding] = useState(false)
  const crumb = { label: 'Groups', to: '/groups' as const }
  if (!group.data) return <DetailState crumb={crumb} query={group} noun="group" />

  const g = group.data
  const hosts = g.hosts ?? []
  const groupPolicies = (policies.data ?? []).filter((p) => (g.policy_ids ?? []).includes(p.id))
  const secret = secrets.data?.find((s) => s.group_id === g.id)

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={g.name}
        actions={
          editable && (
            <>
              <Button size="sm" variant="outlined" icon={<Pencil />} onClick={() => navigate({ to: '/groups/$id/edit', params: { id } })}>Edit</Button>
              <Button size="sm" variant="red-outlined" icon={<Trash2 />}
                onClick={() =>
                  confirmAction({
                    title: `Delete "${g.name}"?`,
                    description: g.policy_count ? 'It still has policies: take them out first (Edit), or they would apply to every device.' : 'Its devices end up in no group.',
                    confirmLabel: 'Delete',
                    run: async () => {
                      await deleteGroup(g.id)
                      navigate({ to: '/groups' })
                    },
                    done: 'Group deleted.',
                  })
                }
              >
                Delete
              </Button>
            </>
          )
        }
      />
      <Facts
        items={[
          ['Devices', g.host_count],
          ['Policies', g.policy_count],
          ['Enroll secret', secret ? `Linked (${secret.secret.slice(0, 6)}…)` : g.has_enroll_secret ? 'Linked' : 'None'],
          ['Description', g.description, { wide: true }],
        ]}
      />
      <Card
        title={`Policies · ${groupPolicies.length}`}
        controls={editable && <Button size="sm" variant="outlined" icon={<Pencil />} onClick={() => navigate({ to: '/groups/$id/edit', params: { id } })}>Choose policies</Button>}
      >
        <DataList
          rows={groupPolicies}
          columns={policyColumns}
          getId={(p) => p.id}
          loading={policies.isPending}
          onRowClick={(p) => navigate({ to: '/policies/$id', params: { id: String(p.id) } })}
          emptyTitle="No policies in this group"
          emptyDescription="Devices in it get only the policies that are in no group."
        />
      </Card>
      <Card title={`Devices · ${hosts.length}`} controls={editable && <Button size="sm" variant="outlined" icon={<Plus />} onClick={() => setAdding(true)}>Add devices</Button>}>
        <DataList
          rows={hosts.slice((page - 1) * per, page * per)}
          columns={hostColumns}
          getId={(h) => h.id}
          onRowClick={(h) => navigate({ to: '/devices/$id', params: { id: String(h.id) } })}
          emptyTitle="No devices in this group"
          emptyDescription="Add devices here, or link an enroll secret so new devices join by themselves."
          pagination={hosts.length > PAGE_SIZES[0] ? { page, perPage: per, total: hosts.length, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } } : undefined}
        />
      </Card>
      <ModalPresence>{adding && <AddDevicesDialog groupId={g.id} groupName={g.name} onClose={() => setAdding(false)} />}</ModalPresence>
    </div>
  )
}
