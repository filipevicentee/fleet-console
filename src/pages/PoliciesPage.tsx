import { getRouteApi } from '@tanstack/react-router'
import { ShieldCheck, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import { YES_NO, type FilterField, type Matchers } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { canEdit, useMe } from '../api/auth'
import { askDeletePolicies, policySearchText, usePolicyActions, usePolicyList, type PolicyRow } from '../lists/policies'
import { clientList } from '../utils/clientList'
import { EVERY, EVERY_DEVICE, groupFilterOptions } from '../utils/groupChoice'

const route = getRouteApi('/policies/')

const groupsOf = (p: PolicyRow) => (p.group_ids.length ? p.groups.join(', ') : EVERY_DEVICE)

const columns: ColumnDef<PolicyRow>[] = [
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
  {
    key: 'groups', label: 'Groups', width: 'minmax(160px, 1.2fr)',
    render: (p) => <span className="block truncate">{groupsOf(p)}</span>,
    exportValue: groupsOf,
  },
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

const matchers: Matchers<PolicyRow> = {
  group: (p, v) => (v === EVERY ? p.group_ids.length === 0 : p.group_ids.includes(Number(v))),
  platform: (p, v) => p.platform.includes(v) || p.platform.includes('All'),
  failing: (p, v) => p.failing > 0 === (v === 'yes'),
  builtin: (p, v) => p.builtin === (v === 'yes'),
}

export default function PoliciesPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const editable = canEdit(useMe().data)

  const { all, groups, loading, error } = usePolicyList()
  const rowActions = usePolicyActions()
  const { rows, total, matching } = clientList(all, search, policySearchText, matchers)
  const filterFields: FilterField[] = [
    { id: 'group', label: 'Group', options: groupFilterOptions(groups) },
    { id: 'platform', label: 'Platform', options: ['macOS', 'Windows'].map((p) => ({ value: p, label: p })) },
    { id: 'failing', label: 'Failing on some device', single: true, options: YES_NO },
    { id: 'builtin', label: 'Built-in', single: true, options: YES_NO },
  ]

  return (
    <ListPage
      title="Policies"
      link={{ label: <>Built-in<span className="max-sm:hidden"> policies</span></>, icon: <ShieldCheck />, onClick: () => navigate({ to: '/policies/built-in' }) }}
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
      loading={loading}
      error={error}
      noun="policies"
      emptyHint="Policies you add show here."
      onRowClick={(r) => navigate({ to: '/policies/$id', params: { id: String(r.id) } })}
      rowActions={rowActions}
      bulkActions={
        editable
          ? (sel) => {
              const own = sel.filter((p) => !p.builtin)
              return own.length ? [{ label: own.length < sel.length ? `Delete ${own.length} (not built-in)` : 'Delete', icon: Trash2, destructive: true, onSelect: () => askDeletePolicies(own) }] : []
            }
          : undefined
      }
    />
  )
}
