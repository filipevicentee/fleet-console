import { currentVersionText, readAppDevices, readApps, readHostApps, type AppDevice, type CatalogApp } from '../api/fleet'
import type { AppRow } from '../lists/apps'
import { csv, csvTime, type CsvColumn } from '../utils/csv'
import { eachOf } from '../utils/eachOf'
import { NO_GROUP } from '../utils/groupChoice'
import { deviceColumns, readDevices, type FullDevice } from './devices'

// Not "missing": Fleet's list may know the program by another name.
const NOT_REPORTED = 'Required, not reported'

type Line = { app: CatalogApp; state: string; device?: FullDevice; found?: AppDevice }

const columns: CsvColumn<Line>[] = [
  ['App', (l) => l.app.name],
  ['Platform', (l) => (l.app.platform === 'windows' ? 'Windows' : 'macOS')],
  ['State', (l) => l.state],
  ...deviceColumns<Line>((l) => l.device),
  ['Installed version', (l) => l.found?.version],
  ['Current version', (l) => currentVersionText(l.app)],
  ['Behind since', (l) => csvTime(l.found?.behind_since)],
  ['Last contact', (l) => csvTime(l.device?.seen_time)],
]

function stateOf(app: CatalogApp, found: AppDevice) {
  if (found.installing) return 'Installing'
  if (found.behind) return 'Behind'
  return app.version_state === 'verified' ? 'Up to date' : 'Installed'
}

const isOffered = (app: CatalogApp, d: FullDevice) => app.platform === d.platform && (app.all_groups || app.group_ids.includes(d.group_id ?? NO_GROUP))

// A row for every device that has the app, and for a required app also for those that should have it.
export async function appsCsv(wanted: AppRow[]) {
  const ids = new Set(wanted.map((a) => a.id))
  const [{ apps }, devices] = await Promise.all([readApps(), readDevices()])
  const lines = await eachOf((apps ?? []).filter((a) => ids.has(a.id)), async (app): Promise<Line[]> => {
    // Without an entry in Fleet's software list nobody can tell which devices have it.
    if (!app.software_title_id) return [{ app, state: 'Not in the software list yet' }]
    const have = new Map((await readAppDevices(app.id)).map((d) => [d.host_id, d]))
    const all = devices.flatMap((device): Line[] => {
      const found = have.get(device.id)
      if (found) return [{ app, state: stateOf(app, found), device, found }]
      if (!app.required || !isOffered(app, device)) return []
      return [{ app, state: device.software_updated_at === device.created_at ? 'Required, not known yet' : NOT_REPORTED, device }]
    })
    if (!all.length) return [{ app, state: 'On no device' }]
    // What needs a look first.
    const fine = (l: Line) => Number(['Up to date', 'Installed'].includes(l.state))
    return all.sort((a, b) => fine(a) - fine(b))
  })
  // Fleet may be installing it there already: only a device's own list tells.
  const all = lines.flat()
  const open = [...new Set(all.flatMap((l) => (l.device && !l.found ? [l.device.id] : [])))]
  const installing = new Map(await eachOf(open, async (id) => [id, (await readHostApps(id)).filter((a) => a.installing).map((a) => a.id)] as const))
  return csv(columns, all.map((l) => (l.device && installing.get(l.device.id)?.includes(l.app.id) ? { ...l, state: 'Installing' } : l)))
}
