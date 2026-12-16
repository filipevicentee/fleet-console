import { Link } from '@tanstack/react-router'
import { AppWindow, Check, CirclePlus, Download, FileCode, Monitor, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button } from '../components/Button'
import { formatRelative } from '../utils/format'
import Card from '../components/Card'
import OnlineChart from './home/OnlineChart'
import { appRequests, attention, banners, notSeen, security, stats, totalDevices } from './home/sampleData'
import { todo } from './placeholder'

const row = 'flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-hover'

function Banners() {
  return banners.map((b) => (
    <div key={b.id} role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800 dark:border-yellow-900 dark:bg-yellow-950 dark:text-yellow-200">
      <TriangleAlert className="size-5 shrink-0" strokeWidth={1.5} />
      <span className="min-w-0 flex-1">{b.text}</span>
      <Link to={b.link.to} className="rounded-lg border border-yellow-300 px-3 py-1 transition hover:bg-yellow-100 dark:border-yellow-800 dark:hover:bg-yellow-900">
        {b.link.label}
      </Link>
    </div>
  ))
}

function Stats() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map((s) => (
        <Link key={s.id} to={s.to} search={'search' in s ? s.search : undefined} className="flex flex-col gap-1 rounded-2xl border border-border bg-bg p-4 transition hover:bg-hover">
          <span className="text-sm text-text-3">{s.label}</span>
          <span className={`text-2xl ${'tone' in s && s.value > 0 ? 'text-accent' : 'text-text-1'}`}>{s.value}</span>
        </Link>
      ))}
    </div>
  )
}

function NeedsAttention() {
  return (
    <Card title="Needs attention" link={{ label: 'View all', to: '/alerts' }} className="lg:col-span-7">
      <ul className="-mx-2 flex flex-col">
        {attention.map((a) => (
          <li key={a.id} className={row}>
            <TriangleAlert className="size-4 shrink-0 text-accent" strokeWidth={1.5} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm text-text-1">
                {a.type} <span className="text-text-3">· {a.device}</span>
              </div>
              <div className="truncate text-xs text-text-3">{a.detail}</div>
            </div>
            <span className="shrink-0 text-xs text-text-3">{formatRelative(a.at)}</span>
            <Button variant="outlined" size="sm" icon={<Check />} onClick={todo}>
              Done
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function AppRequests() {
  return (
    <Card title="App requests" link={{ label: 'View all', to: '/alerts', search: { type: 'app_requested' } }} className="lg:col-span-5">
      <ul className="flex flex-col gap-3">
        {appRequests.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
            <div className="flex items-baseline justify-between gap-3">
              <a href={r.url} target="_blank" rel="noreferrer" className="truncate text-sm text-text-1 hover:underline">
                {r.app}
              </a>
              <span className="shrink-0 text-xs text-text-3">{formatRelative(r.at)}</span>
            </div>
            <div className="truncate text-xs text-text-3">
              {r.usedBy} · {r.device}
            </div>
            <p className="line-clamp-2 text-sm text-text-2">{r.reason}</p>
            <div className="flex gap-2">
              <Button size="sm" icon={<Download />} onClick={todo}>
                Install on this device
              </Button>
              <Button variant="outlined" size="sm" onClick={todo}>
                Done
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Security() {
  return (
    <Card title="Security at a glance" link={{ label: 'Policies', to: '/policies' }} className="lg:col-span-5">
      <ul className="flex flex-col gap-4">
        {security.map((s) => {
          const failing = totalDevices - s.passing
          return (
            <li key={s.id} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-text-1">{s.label}</span>
                <span className="text-text-3">
                  {s.passing} of {totalDevices}
                  {failing > 0 && <span className="text-accent"> · {failing} failing</span>}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-text-4" role="meter" aria-label={s.label} aria-valuemin={0} aria-valuemax={totalDevices} aria-valuenow={s.passing}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${(s.passing / totalDevices) * 100}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function NotSeen() {
  return (
    <Card title="Not seen for 7+ days" link={{ label: 'Devices', to: '/devices' }} className="lg:col-span-7">
      <ul className="-mx-2 flex flex-col">
        {notSeen.map((d) => (
          <li key={d.id} className={row}>
            <Monitor className="size-4 shrink-0 text-text-3" strokeWidth={1.5} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm text-text-1">
                {d.name} <span className="text-text-3">· {d.platform === 'darwin' ? 'macOS' : 'Windows'}</span>
              </div>
              <div className="truncate text-xs text-text-3">{d.usedBy ?? 'No "Used by" email'}</div>
            </div>
            <span className="shrink-0 text-xs text-text-3">{formatRelative(d.lastSeen)}</span>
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

// TODO: everything here is sample data (see home/sampleData.ts) until the page reads from Fleet.
export default function HomePage() {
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
        <NotSeen />
        <QuickActions />
      </div>
    </div>
  )
}
