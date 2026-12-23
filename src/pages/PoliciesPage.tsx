import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Pencil, ShieldCheck, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import { YES_NO, type FilterField, type Matchers } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { canEdit, useMe } from '../api/auth'
import { platformLabel, useAutomation, useGroupAssignments, useGroups, usePolicies, useBuiltinPolicyIds } from '../api/fleet'
import { clientList } from '../utils/clientList'
import { deletePolicies } from '../api/actions'
import { confirmAction } from '../utils/feedback'

const route = getRouteApi('/policies/')

function askDelete(rows: Policy[]) {
  confirmAction({
    title: rows.length === 1 ? `Delete "${rows[0].name}"?` : `Delete ${rows.length} policies?`,
    description: 'Their results on every device are deleted too.',
    confirmLabel: 'Delete',
    run: () => deletePolicies(rows.map((p) => p.id)),
    done: rows.length === 1 ? 'Policy deleted.' : 'Policies deleted.',
  })
}

export type Policy = {
  id: number
  name: string
  platform: string[] // e.g. ["macOS", "Windows"]
  groups: string[]
  group_ids: number[]
  passing: number
  failing: number
  on_failure: 'check' | 'notify' | 'script'
  builtin: boolean
}

const columns: ColumnDef<Policy>[] = [
  {
    key: 'name',
    label: 'Name',
    width: 'minmax(260px, 2.5fr)',
    render: (p) => (
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{p.name}</span>
        {p.builtin && <span className="shrink-0 rounded border border-border px-1.5 text-xs text-text-3">Built-in</span>}
      </span>
    ),
    exportValue: (p) => p.name,
  },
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

const NO_GROUP = 'none'
const matchers: Matchers<Policy> = {
  group: (p, v) => (v === NO_GROUP ? p.group_ids.length === 0 : p.group_ids.includes(Number(v))),
  platform: (p, v) => p.platform.includes(v) || p.platform.includes('All'),
  failing: (p, v) => p.failing > 0 === (v === 'yes'),
  builtin: (p, v) => p.builtin === (v === 'yes'),
}

export default function PoliciesPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const editable = canEdit(useMe().data)

  const policies = usePolicies()
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const automation = useAutomation()
  const builtinIds = useBuiltinPolicyIds()
  const builtin = new Set(builtinIds.data ?? [])
  const groupIds = (id: number) => assignments.data?.policy_groups[String(id)] ?? []
  const all: Policy[] = (policies.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    platform: p.platform ? p.platform.split(',').map((x) => platformLabel(x.trim())) : ['All'],
    groups: groupIds(p.id).map((g) => groups.data?.find((x) => x.id === g)?.name).filter((n): n is string => !!n),
    group_ids: groupIds(p.id),
    passing: p.passing_host_count,
    failing: p.failing_host_count,
    on_failure: automation.data?.policies[String(p.id)]?.action ?? 'check',
    builtin: builtin.has(p.id),
  }))
  const { rows, total, matching } = clientList(all, search, (p) => [p.name], matchers)
  const filterFields: FilterField[] = [
    { id: 'group', label: 'Group', options: [...(groups.data ?? []).map((g) => ({ value: String(g.id), label: g.name })), { value: NO_GROUP, label: 'Every device (in no group)' }] },
    { id: 'platform', label: 'Platform', options: ['macOS', 'Windows'].map((p) => ({ value: p, label: p })) },
    { id: 'failing', label: 'Failing on some device', single: true, options: YES_NO },
    { id: 'builtin', label: 'Built-in', single: true, options: YES_NO },
  ]

  return (
    <ListPage
      title="Policies"
      link={{ label: 'Built-in policies', icon: <ShieldCheck />, onClick: () => navigate({ to: '/policies/built-in' }) }}
      add={editable ? { label: 'Add Policy', onClick: () => navigate({ to: '/policies/new' }) } : undefined}
      selectable={editable}
      exportAs={{ name: 'policies.csv', rows: matching }}
      search={search}
      setSearch={setSearch}
      searchHint="Search by name"
      filterFields={filterFields}
      columns={columns}
      rows={rows}
      total={total}
      loading={policies.isPending || assignments.isPending || builtinIds.isPending}
      error={policies.error}
      noun="policies"
      emptyHint="Policies you add show here."
      onRowClick={(r) => navigate({ to: '/policies/$id', params: { id: String(r.id) } })}
      rowActions={(r) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/policies/$id', params: { id: String(r.id) } }) },
        ...(editable ? [{ label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/policies/$id/edit', params: { id: String(r.id) } }) }] : []),
        // Built-in policies are not deleted here: they go when their set is turned off.
        ...(editable && !r.builtin ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete([r]) }] : []),
      ]}
      bulkActions={
        editable
          ? (sel) => {
              const own = sel.filter((p) => !p.builtin)
              return own.length ? [{ label: own.length < sel.length ? `Delete ${own.length} (not built-in)` : 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(own) }] : []
            }
          : undefined
      }
    />
  )
}
