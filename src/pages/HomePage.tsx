import { useState } from 'react'
import { ModalPresence } from '../components/Modal'
import { Link } from '@tanstack/react-router'
import { AppWindow, Check, CirclePlus, Download, FileCode, Monitor, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button } from '../components/Button'
import { formatRelative } from '../utils/format'
import Card from '../components/Card'
import OnlineChart from './home/OnlineChart'
import { platformLabel, useNotifications, usePolicies, usedBy } from '../api/fleet'
import { sentence, severityOf, TYPE_LABELS, type Notification } from './alerts/notificationTypes'
import { useBanners, useNotSeen, useStats } from './home/homeData'
import { markDone } from '../api/actions'
import { canEdit, useMe } from '../api/auth'
import { runAction } from '../utils/feedback'
import InstallOnDeviceDialog from './alerts/InstallOnDeviceDialog'

const row = 'flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-hover'

const empty = (text: string) => <p className="py-2 text-sm text-text-3">{text}</p>
const failed = (e: Error) => <p className="py-2 text-sm text-destructive">Could not load from Fleet: {e.message}</p>

function Banners() {
  return useBanners().map((b) => (
    <div key={b.id} role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800 dark:border-yellow-900 dark:bg-yellow-950 dark:text-yellow-200">
      <TriangleAlert className="size-5 shrink-0" strokeWidth={1.5} />
      <span className="min-w-0 flex-1">{b.text}</span>
      {b.link && (
        <Link to={b.link.to} search={b.link.search} className="rounded-lg border border-yellow-300 px-3 py-1 transition hover:bg-yellow-100 dark:border-yellow-800 dark:hover:bg-yellow-900">
          {b.link.label}
        </Link>
      )}
    </div>
  ))
}

// Lists filtered to what this page shows. Alerts starts with what is open by itself.
const OPEN_REQUESTS = { filters: { state: ['open'], type: ['app_requested'] } }
const ONLINE = { filters: { status: ['online'] } }
const NOT_SEEN = { filters: { contact: ['over_7d'] } }
const FAILING = { filters: { failing: ['yes'] } }

function Stats() {
  const s = useStats()
  const stats = [
    { id: 'devices', label: 'Devices', value: s.total, to: '/devices' },
    { id: 'online', label: 'Online now', value: s.online, to: '/devices', search: ONLINE },
    { id: 'attention', label: 'Needs attention', value: s.attention, to: '/alerts', tone: 'warning' as const },
    { id: 'failing', label: 'Failing policies', value: s.failingPolicies, to: '/policies', search: FAILING, tone: 'warning' as const },
    { id: 'requests', label: 'App requests', value: s.requests, to: '/alerts', search: OPEN_REQUESTS },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map((s) => (
        <Link key={s.id} to={s.to} search={'search' in s ? s.search : undefined} className="flex flex-col gap-1 rounded-2xl border border-border bg-bg p-4 transition hover:bg-hover">
          <span className="text-sm text-text-3">{s.label}</span>
          <span className={`text-2xl ${'tone' in s && (s.value ?? 0) > 0 ? 'text-accent' : 'text-text-1'}`}>{s.value ?? '–'}</span>
        </Link>
      ))}
    </div>
  )
}

function NeedsAttention() {
  const editable = canEdit(useMe().data)
  const q = useNotifications('attention')
  const items = ((q.data?.notifications ?? []) as Notification[]).filter((n) => n.type !== 'app_requested').slice(0, 5)
  return (
    <Card title="Needs attention" link={{ label: 'View all', to: '/alerts' }} className="lg:col-span-7">
      {q.error ? failed(q.error) : q.isPending ? empty('Loading…') : items.length === 0 && empty('Nothing needs attention.')}
      <ul className="-mx-2 flex flex-col">
        {items.map((a) => (
          <li key={a.id} className={row}>
            <Link to="/alerts/$id" params={{ id: String(a.id) }} search={{ type: a.type }} className="flex min-w-0 flex-1 items-center gap-3">
              <TriangleAlert className={`size-4 shrink-0 ${severityOf(a.type) === 'critical' ? 'text-destructive' : 'text-accent'}`} strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-text-1">
                  {TYPE_LABELS[a.type] ?? a.type} <span className="text-text-3">· {a.host_name}</span>
                </div>
                <div className="truncate text-xs text-text-3">{a.detail || sentence(a)}</div>
              </div>
              <span className="shrink-0 text-xs text-text-3">{formatRelative(a.created_at)}</span>
            </Link>
            {editable && (
              <Button variant="outlined" size="sm" icon={<Check />} onClick={() => runAction(() => markDone([a.id]), 'Marked as done.')}>
                Done
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function AppRequests() {
  const editable = canEdit(useMe().data)
  const [installFor, setInstallFor] = useState<{ host_id: number; host_name: string; host_platform?: string; subject?: string } | null>(null)
  const q = useNotifications('attention', 'app_requested')
  const requests = (q.data?.notifications ?? []).slice(0, 3)
  return (
    <Card title="App requests" link={{ label: 'View all', to: '/alerts', search: OPEN_REQUESTS }} className="lg:col-span-5">
      {q.error ? failed(q.error) : q.isPending ? empty('Loading…') : requests.length === 0 && empty('No open requests.')}
      <ul className="flex flex-col gap-3">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
            <div className="flex items-baseline justify-between gap-3">
              <Link to="/alerts/$id" params={{ id: String(r.id) }} search={{ type: 'app_requested' }} className="truncate text-sm text-text-1 underline-offset-2 hover:underline">
                {r.subject || '(no name)'}
              </Link>
              <span className="shrink-0 text-xs text-text-3">{formatRelative(r.created_at)}</span>
            </div>
            <div className="truncate text-xs text-text-3">
              {r.actor || 'Someone'} · {r.host_name}
            </div>
            {/* What a person typed at a device: text to read and copy, never a link to click. */}
            {r.link && <div className="truncate text-xs text-text-3" title={r.link}>{r.link}</div>}
            {r.detail && <p className="line-clamp-2 text-sm text-text-2">{r.detail}</p>}
            {editable && (
              <div className="flex gap-2">
                {r.host_exists && (
                  <Button size="sm" icon={<Download />} onClick={() => setInstallFor(r)}>
                    Install on this device
                  </Button>
                )}
                <Button variant="outlined" size="sm" onClick={() => runAction(() => markDone([r.id]), 'Marked as done.')}>
                  Done
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <ModalPresence>{installFor && <InstallOnDeviceDialog hostId={installFor.host_id} hostName={installFor.host_name} platform={installFor.host_platform} requested={installFor.subject} onClose={() => setInstallFor(null)} />}</ModalPresence>
    </Card>
  )
}

// Every policy with answers, the ones failing most first. Fleet counts them once an hour.
function Security() {
  const q = usePolicies()
  const policies = (q.data ?? [])
    .map((p) => ({ id: p.id, label: p.name, passing: p.passing_host_count, total: p.passing_host_count + p.failing_host_count }))
    .filter((p) => p.total > 0)
    .sort((a, b) => b.total - b.passing - (a.total - a.passing) || a.label.localeCompare(b.label))
    .slice(0, 6)
  return (
    <Card title="Security at a glance" link={{ label: 'Policies', to: '/policies' }} className="lg:col-span-5">
      {q.error ? failed(q.error) : q.isPending ? empty('Loading…') : policies.length === 0 && empty('No policy has answers yet.')}
      <ul className="flex flex-col gap-4">
        {policies.map((s) => {
          const failing = s.total - s.passing
          return (
            <li key={s.id} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-text-1">{s.label}</span>
                <span className="shrink-0 text-text-3">
                  {s.passing} of {s.total}
                  {failing > 0 && <span className="text-accent"> · {failing} failing</span>}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-text-4" role="meter" aria-label={s.label} aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.passing}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${(s.passing / s.total) * 100}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function NotSeen({ className }: { className: string }) {
  const q = useNotSeen()
  const devices = (q.data ?? []).slice(0, 5)
  return (
    <Card title="Not seen for 7+ days" link={{ label: 'Devices', to: '/devices', search: NOT_SEEN }} className={className}>
      {q.error ? failed(q.error) : q.isPending ? empty('Loading…') : devices.length === 0 && empty('Every device reported in the last 7 days.')}
      <ul className="-mx-2 flex flex-col">
        {devices.map((d) => (
          <li key={d.id}>
            <Link to="/devices/$id" params={{ id: String(d.id) }} className={row}>
              <Monitor className="size-4 shrink-0 text-text-3" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-text-1">
                  {d.display_name} <span className="text-text-3">· {platformLabel(d.platform)}</span>
                </div>
                <div className="truncate text-xs text-text-3">{usedBy(d.device_mapping) ?? 'No "Used by" email'}</div>
              </div>
              <span className="shrink-0 text-xs text-text-3">{formatRelative(d.seen_time)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

const quickActions = [
  { label: 'Add app', to: '/app-catalog/new', icon: AppWindow },
  { label: 'Upload script', to: '/scripts/new', icon: FileCode },
  { label: 'New policy', to: '/policies/new', icon: ShieldCheck },
]

function QuickActions() {
  return (
    <Card title="Quick actions" className="lg:col-span-5">
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
        {quickActions.map(({ label, to, icon: Icon }) => (
          <Link key={to} to={to} className="flex items-center gap-2.5 rounded-xl border border-border px-3 py-3 text-sm text-text-1 transition hover:bg-hover">
            <Icon className="size-5 shrink-0 text-text-3" strokeWidth={1.5} />
            <span className="flex-1">{label}</span>
            <CirclePlus className="size-4 shrink-0 text-text-3" strokeWidth={1.5} />
          </Link>
        ))}
      </div>
    </Card>
  )
}

export default function HomePage() {
  const editable = canEdit(useMe().data)
  return (
    <div className="flex flex-col gap-4 p-6">
      <h1 className="text-xl text-text-1">Home</h1>
      <Banners />
      <Stats />
      <div className="grid gap-4 lg:grid-cols-12">
        <NeedsAttention />
        <AppRequests />
        <OnlineChart className="lg:col-span-7" />
        <Security />
        <NotSeen className={editable ? 'lg:col-span-7' : 'lg:col-span-12'} />
        {editable && <QuickActions />}
      </div>
    </div>
  )
}
