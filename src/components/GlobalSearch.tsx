import { useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronDown, Search, X } from 'lucide-react'
import { useMe } from '../api/auth'
import { hostSearchText } from '../api/fleet'
import { appSearchText, useAppActions, useAppList } from '../lists/apps'
import { useDeviceActions, useDeviceList, type Device } from '../lists/devices'
import { groupSearchText, useGroupActions, useGroupList } from '../lists/groups'
import { policySearchText, usePolicyActions, usePolicyList } from '../lists/policies'
import { scriptSearchText, useScriptActions, useScriptList } from '../lists/scripts'
import { canOpen } from '../utils/access'
import { searched } from '../utils/clientList'
import { contains } from '../utils/filters'
import { menuAt, type MenuAt } from '../utils/menu'
import { navItems } from '../utils/navItems'
import { Closing } from '../utils/presence'
import { ContextMenu, type MenuItem } from './ActionMenu'
import Modal, { ModalPresence } from './Modal'
import PageLoading from './PageLoading'

// The search in the top bar. It looks through the lists below the way each one's own page does (src/lists), and
// offers the same actions. Every list shows its first few matches; the rest is on its page, one click away.

const SHOWN = 5

type ListPath = '/devices' | '/groups' | '/policies' | '/scripts' | '/app-catalog'
type Hit = { id: number; name: string; detail: string; actions: MenuItem[] }
// Where all of them are listed: a page with tabs has one link for each that has some.
type More = { label: string; tab?: 'onboarding' }
type Section = { path: ListPath; label: string; total: number; hits: Hit[]; error: Error | null; more?: More[] }

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function moreDevices(found: Device[]): More[] {
  const onboarding = found.filter((d) => d.onboarding).length
  const inUse = found.length - onboarding
  const all = (n: number) => (n === 1 ? 'Show 1 device' : `Show all ${n} devices`)
  return [
    ...(inUse ? [{ label: `${all(inUse)}${onboarding ? ' in use' : ''}` }] : []),
    ...(onboarding ? [{ label: `${all(onboarding)} in onboarding`, tab: 'onboarding' as const }] : []),
  ]
}

function useSections(q: string) {
  const withApps = canOpen('/app-catalog', useMe().data)
  const devices = useDeviceList()
  const groups = useGroupList()
  const policies = usePolicyList()
  const scripts = useScriptList()
  const apps = useAppList(withApps)
  const deviceActions = useDeviceActions()
  const groupActions = useGroupActions()
  const policyActions = usePolicyActions()
  const scriptActions = useScriptActions()
  const appActions = useAppActions()

  function section<T extends { id: number }>(
    path: ListPath,
    label: string,
    list: { all: T[]; error: Error | null },
    text: (row: T) => (string | null | undefined)[],
    name: (row: T) => string,
    detail: (row: T) => (string | null | undefined | false)[],
    actions: (row: T) => MenuItem[],
  ): Section {
    const startsWith = (row: T) => name(row).toLowerCase().startsWith(q.toLowerCase())
    const found = searched(list.all, q, text)
    // Names that begin with what was typed go first; otherwise the order of the page.
    const best = [...found.filter(startsWith), ...found.filter((row) => !startsWith(row))].slice(0, SHOWN)
    return {
      path,
      label,
      error: list.error,
      total: found.length,
      hits: best.map((row) => {
        const parts = detail(row).filter((d): d is string => !!d)
        // Found by something that is not on screen, such as a serial number: then that is shown too.
        const why = [name(row), ...parts].some((t) => contains(t, q)) ? undefined : text(row).find((t) => contains(t, q))
        return { id: row.id, name: name(row), detail: [why, ...parts].filter(Boolean).join(' · '), actions: actions(row) }
      }),
    }
  }

  return {
    loading: [devices, groups, policies, scripts, apps].some((l) => l.loading),
    sections: [
      {
        ...section('/devices', 'Devices', devices, hostSearchText, (d) => d.display_name, (d) => [d.onboarding && 'Onboarding', d.used_by, d.group, d.platform_label], deviceActions),
        more: moreDevices(searched(devices.all, q, hostSearchText)),
      },
      section('/groups', 'Groups', groups, groupSearchText, (g) => g.name, (g) => [count(g.devices, 'device', 'devices'), count(g.policies, 'policy', 'policies')], groupActions),
      section('/policies', 'Policies', policies, policySearchText, (p) => p.name, (p) => [p.platform.join(', ').replace(/^All$/, 'Every platform'), p.failing > 0 && `${p.failing} failing`, p.builtin && 'Built-in'], policyActions),
      section('/scripts', 'Scripts', scripts, scriptSearchText, (s) => s.name, (s) => [s.platform], scriptActions),
      ...(withApps ? [section('/app-catalog', 'Apps', apps, appSearchText, (a) => a.name, (a) => [a.platform, a.version], appActions)] : []),
    ].filter((s) => s.error || s.total > 0),
  }
}

const panel = 'absolute inset-x-0 top-full z-50 mt-2 max-h-[min(70dvh,36rem)] origin-top rounded-2xl border border-border bg-bg p-2 shadow-md transition-[opacity,scale] duration-150 starting:scale-98 starting:opacity-0'
const rowLook = 'flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-active'

function Result({ section, hit, first, open, marked, onToggle, onMenu, onDone }: {
  section: Section
  hit: Hit
  first: boolean // the one Enter opens while the text is being typed
  open: boolean // its actions are shown
  marked: boolean // a right-click menu is open on it
  onToggle: () => void
  onMenu: (e: MouseEvent) => void
  onDone: () => void
}) {
  const Icon = navItems.find((n) => n.to === section.path)?.icon ?? Search
  return (
    <li data-hit onContextMenu={onMenu} className={`rounded-lg transition-colors ${open || marked ? 'bg-hover' : 'hover:bg-hover'} ${first ? 'in-data-typing:not-group-hover/results:bg-hover' : ''}`}>
      <div className="flex items-center">
        <Link
          to={`${section.path}/$id`}
          params={{ id: String(hit.id) }}
          onClick={(e) => {
            // Opened in another tab, the results stay for the next one.
            if (!e.ctrlKey && !e.metaKey && !e.shiftKey) onDone()
          }}
          className={rowLook}
        >
          <Icon className="size-4 shrink-0 text-text-3" strokeWidth={1.5} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-text-1">{hit.name}</span>
            <span className="block truncate text-xs text-text-3">{hit.detail}</span>
          </span>
        </Link>
        <button
          type="button"
          aria-label={`Actions for ${hit.name}`}
          aria-expanded={open}
          onClick={onToggle}
          className="mr-2 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-3 transition hover:bg-active/60 hover:text-text-1"
        >
          <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.5} />
        </button>
      </div>
      <div
        className={`grid transition-[grid-template-rows,visibility] ${open ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`}
        onTransitionEnd={(e) => {
          if (open && e.target === e.currentTarget) e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        }}
      >
        <div className="overflow-hidden">
          <div className="flex flex-wrap gap-1 px-2 pb-2 pl-8">
            {hit.actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={a.onSelect}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm transition hover:bg-active/60 ${a.destructive ? 'text-destructive' : 'text-text-2'}`}
              >
                {a.icon && <a.icon className="size-4 shrink-0" strokeWidth={1.5} />}
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </li>
  )
}

// Drawn only once something is typed, but mounted a little earlier, so that the lists are already on their way.
// `floating`: a panel under the box, which fades by itself; otherwise the window around it does.
function Results({ text, menu, floating, onMenu, onDone }: { text: string; menu: MenuAt | null; floating?: boolean; onMenu: (m: MenuAt | null) => void; onDone: () => void }) {
  const q = text.trim()
  const { sections, loading } = useSections(q)
  const [open, setOpen] = useState<string | null>(null)
  const closing = useContext(Closing)
  if (!q) return null

  // Whatever is picked, the results make room for it: a page, or a window that asks first.
  const closingFirst = (items: MenuItem[]) => items.map((i) => ({ ...i, onSelect: () => { onDone(); i.onSelect() } }))

  let body: ReactNode
  if (loading) body = <PageLoading />
  else if (!sections.length) body = <p className="px-3 py-6 text-center text-sm wrap-break-word text-text-3">Nothing matches "{q}".</p>
  else {
    body = sections.map((s, n) => (
      <section key={s.path} aria-label={s.label} className="not-first:mt-2">
        <h2 className="px-3 pt-2 pb-1 text-xs text-text-3">{s.label}</h2>
        {s.error && <p className="px-3 py-2 text-sm text-destructive">Could not load from Fleet: {s.error.message}</p>}
        <ul className="flex flex-col gap-0.5">
          {s.hits.map((h, i) => {
            const key = `${s.path}/${h.id}`
            const hit = { ...h, actions: closingFirst(h.actions) }
            return (
              <Result
                key={key}
                section={s}
                hit={hit}
                first={n === 0 && i === 0}
                open={open === key}
                marked={menu?.row === key}
                onToggle={() => setOpen(open === key ? null : key)}
                onMenu={(e) => onMenu(menuAt(e, key, hit.actions))}
                onDone={onDone}
              />
            )
          })}
        </ul>
        {s.total > s.hits.length && (
          (s.more ?? [{ label: `Show all ${s.total} ${s.label.toLowerCase()}` }]).map((m) => (
            <div key={m.label} data-hit className="flex">
              <Link to={s.path} search={{ q, tab: m.tab }} onClick={onDone} className={`${rowLook} text-sm text-accent hover:bg-hover`}>
                {m.label}
              </Link>
            </div>
          ))
        )}
      </section>
    ))
  }
  return (
    <div role="region" aria-label="Search results" className={`group/results overflow-y-auto overscroll-contain ${floating ? `${panel} ${closing ? 'pointer-events-none scale-98 opacity-0' : ''}` : '-mx-1 mt-2 max-h-[calc(100dvh-7.5rem)]'}`}>
      {body}
    </div>
  )
}

function SearchInput({ text, onText, onOpen, autoFocus, className }: { text: string; onText: (t: string) => void; onOpen?: () => void; autoFocus?: boolean; className: string }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <label className={`flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-bg pr-3 pl-4 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-active ${className}`}>
      <input
        ref={input}
        type="search"
        autoFocus={autoFocus}
        aria-label="Search everything"
        placeholder="Search"
        value={text}
        onChange={(e) => onText(e.target.value)}
        onClick={onOpen}
        className="min-w-0 flex-1 bg-transparent font-light text-text-1 outline-none placeholder:text-text-3 [&::-webkit-search-cancel-button]:hidden"
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear"
          onClick={() => {
            onText('')
            input.current?.focus()
          }}
          className="-m-1 cursor-pointer rounded-md p-1 text-text-3 transition hover:text-text-1"
        >
          <X className="size-4" strokeWidth={1.5} />
        </button>
      ) : (
        <Search className="size-4 shrink-0 text-text-3" strokeWidth={1.5} />
      )}
    </label>
  )
}

// Down and Up go from the box to the results and back; Enter in the box opens the first one.
function onKeys(e: KeyboardEvent<HTMLElement>) {
  const input = e.currentTarget.querySelector('input')
  const hits = [...e.currentTarget.querySelectorAll('[data-hit]')]
  if (e.key === 'Enter' && e.target === input) {
    hits[0]?.querySelector('a')?.click()
  } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
    e.preventDefault()
    const next = hits.findIndex((h) => h.contains(document.activeElement)) + (e.key === 'ArrowDown' ? 1 : -1)
    ;(next < 0 ? input : hits[Math.min(next, hits.length - 1)].querySelector('a'))?.focus()
  }
}

// What the box in the bar and the window on small screens have in common.
function useSearchState() {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [typing, setTyping] = useState(false) // the cursor is in the box
  const [menu, setMenu] = useState<MenuAt | null>(null)
  const menuClosed = useCallback(() => setMenu(null), [])
  const done = useCallback(() => setOpen(false), [])
  const container = {
    'data-typing': typing || undefined,
    onFocus: (e: React.FocusEvent) => setTyping(e.target instanceof HTMLInputElement),
    onBlur: () => setTyping(false),
  }
  return { text, setText, open, setOpen, menu, setMenu, menuClosed, done, container }
}

const inMenu = (t: EventTarget | null) => t instanceof Element && !!t.closest('[role=menu]')

// The box in the top bar, with the results under it.
export function SearchBar() {
  const { text, setText, open, setOpen, menu, setMenu, menuClosed, done, container } = useSearchState()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: globalThis.MouseEvent) => {
      if (!box.current?.contains(e.target as Node) && !inMenu(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, setOpen])

  return (
    <>
      <div
        ref={box}
        {...container}
        role="search"
        onBlur={(e) => {
          container.onBlur()
          if (e.relatedTarget && !box.current?.contains(e.relatedTarget) && !inMenu(e.relatedTarget)) setOpen(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault() // the browser would empty the box
            box.current?.querySelector('input')?.focus()
            setOpen(false)
          } else {
            if (e.key === 'ArrowDown') setOpen(true)
            onKeys(e)
          }
        }}
        className="relative hidden w-[472px] min-w-0 shrink max-lg:max-w-[360px] md:block"
      >
        <SearchInput
          text={text}
          onText={(t) => {
            setText(t)
            setOpen(true)
          }}
          onOpen={() => setOpen(true)}
          className="h-7 text-sm"
        />
        <ModalPresence>
          {open && <Results floating text={text} menu={menu} onMenu={setMenu} onDone={done} />}
        </ModalPresence>
      </div>
      <ContextMenu at={menu} label="Actions" onClosed={menuClosed} />
    </>
  )
}

// On small screens the box makes way for a button, which opens the same search in a window.
export function SearchButton({ className }: { className: string }) {
  const { text, setText, open, setOpen, menu, setMenu, menuClosed, done, container } = useSearchState()
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Search" className={className}>
        <Search className="size-5" strokeWidth={1.5} />
      </button>
      <ModalPresence>
        {open && (
          <Modal open top onClose={done}>
            <div
              {...container}
              role="search"
              onKeyDown={(e) => {
                if (e.key === 'Escape') e.preventDefault()
                onKeys(e)
              }}
            >
              <div className="flex items-center gap-3">
                {/* 16 px: with smaller text an iPhone zooms in on the box */}
                <SearchInput text={text} onText={setText} autoFocus className="h-10 flex-1 text-base" />
                <button type="button" onClick={done} className="cursor-pointer pr-1 text-sm text-text-3 transition hover:text-text-1">
                  Close
                </button>
              </div>
              <Results text={text} menu={menu} onMenu={setMenu} onDone={done} />
            </div>
          </Modal>
        )}
      </ModalPresence>
      <ContextMenu at={menu} label="Actions" onClosed={menuClosed} />
    </>
  )
}
