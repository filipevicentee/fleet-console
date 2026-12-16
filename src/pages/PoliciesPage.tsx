import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { platformLabel, useAutomation, useGroupAssignments, useGroups, usePolicies } from '../api/fleet'
import { clientList } from '../utils/clientList'
import { todo } from './placeholder'

const route = getRouteApi('/policies/')

export type Policy = {
  id: number
  name: string
  platform: string[] // e.g. ["macOS", "Windows"]
  groups: string[]
  passing: number
  failing: number
  on_failure: 'check' | 'notify' | 'script'
}

const columns: ColumnDef<Policy>[] = [
  { key: 'name', label: 'Name', width: 'minmax(260px, 2.5fr)' },
  { key: 'platform', label: 'Platform', width: 'minmax(130px, 1fr)' },
  { key: 'groups', label: 'Groups', width: 'minmax(160px, 1.2fr)' },
  { key: 'passing', label: 'Passing', width: '100px' },
  {
    key: 'failing',
    label: 'Failing',
    width: '100px',
    render: (p) => <span className={p.failing > 0 ? 'text-destructive' : ''}>{p.failing}</span>,
    exportValue: (p) => p.failing,
  },
  {
    key: 'on_failure',
    label: 'On Failure',
    width: 'minmax(130px, 1fr)',
    badge: {
      check: { label: 'Check only', color: 'gray' },
      notify: { label: 'Notify', color: 'yellow' },
      script: { label: 'Run a script', color: 'blue' },
    },
  },
]

export default function PoliciesPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const policies = usePolicies()
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const automation = useAutomation()
  const groupNames = (id: number) =>
    (assignments.data?.policy_groups[String(id)] ?? []).map((g) => groups.data?.find((x) => x.id === g)?.name).filter((n): n is string => !!n)
  const all: Policy[] = (policies.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    platform: p.platform ? p.platform.split(',').map((x) => platformLabel(x.trim())) : ['All'],
    groups: groupNames(p.id),
    passing: p.passing_host_count,
    failing: p.failing_host_count,
    on_failure: automation.data?.policies[String(p.id)]?.action ?? 'check',
  }))
  const { rows, total } = clientList(all, search, (p) => [p.name, ...p.groups])

  return (
    <ListPage
      title="Policies"
      add={{ label: 'Add Policy', onClick: () => navigate({ to: '/policies/new' }) }}
      exportName="policies.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={total}
      loading={policies.isPending}
      error={policies.error}
      noun="policies"
      emptyHint="Policies you add show here."
      onRowClick={(r) => navigate({ to: '/policies/$id', params: { id: String(r.id) } })}
      rowActions={(r) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/policies/$id', params: { id: String(r.id) } }) },
        { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/policies/$id/edit', params: { id: String(r.id) } }) },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: todo },
      ]}
      bulkActions={() => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: todo }]}
    />
  )
}
