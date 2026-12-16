// Placeholder data for the home dashboard, until it reads from Fleet.
const now = Date.now()
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()

export type Banner = { id: string; text: string; link: { label: string; to: string } }

export const banners: Banner[] = [
  {
    id: 'apns',
    text: 'The Apple push certificate expires in 23 days. Renew it with the same Apple Account, or every Mac has to turn MDM on again.',
    link: { label: 'Renew', to: '/settings/mdm' },
  },
]

export const totalDevices = 41

export const stats = [
  { id: 'devices', label: 'Devices', value: totalDevices, to: '/devices' },
  { id: 'online', label: 'Online now', value: 38, to: '/devices' },
  { id: 'attention', label: 'Needs attention', value: 4, to: '/alerts', tone: 'warning' as const },
  { id: 'failing', label: 'Failing policies', value: 3, to: '/policies', tone: 'warning' as const },
  { id: 'requests', label: 'App requests', value: 2, to: '/alerts', search: { type: 'app_requested' as const } },
]

export type AttentionItem = { id: number; type: string; device: string; detail: string; at: string }

export const attention: AttentionItem[] = [
  { id: 1, type: 'Fix did not help', device: 'LIS-PC-014', detail: 'Recovery key is stored in Fleet (C:)', at: ago(25) },
  { id: 2, type: 'App install failed', device: 'LIS-PC-007', detail: 'Slack: the installer returned 1603', at: ago(140) },
  { id: 3, type: 'Policy failed', device: 'MAD-MAC-003', detail: 'MDM is turned on', at: ago(60 * 5) },
  { id: 4, type: 'Check not answering', device: 'POR-PC-021', detail: 'BitLocker is on (C:)', at: ago(60 * 26) },
]

export type AppRequest = { id: number; app: string; url: string; reason: string; usedBy: string; device: string; at: string }

export const appRequests: AppRequest[] = [
  { id: 1, app: 'Figma', url: 'https://www.figma.com/downloads/', reason: 'Reviewing the new booking page designs with marketing.', usedBy: 'ana.silva@example.com', device: 'LIS-PC-011', at: ago(45) },
  { id: 2, app: 'Zoom', url: 'https://zoom.us/download', reason: 'Calls with a partner who only uses Zoom.', usedBy: 'joao.costa@example.com', device: 'POR-MAC-002', at: ago(60 * 20) },
]

export const security = [
  { id: 'encryption', label: 'Disk encrypted', passing: 37 },
  { id: 'key', label: 'Recovery key stored in Fleet', passing: 36 },
  { id: 'mdm', label: 'MDM on', passing: 40 },
  { id: 'standard', label: 'Standard users only', passing: 39 },
  { id: 'os', label: 'OS up to date', passing: 31 },
]

export type StaleDevice = { id: number; name: string; usedBy: string | null; platform: 'windows' | 'darwin'; lastSeen: string }

export const notSeen: StaleDevice[] = [
  { id: 12, name: 'FAR-PC-004', usedBy: 'rita.lopes@example.com', platform: 'windows', lastSeen: ago(60 * 24 * 23) },
  { id: 31, name: 'LIS-MAC-009', usedBy: null, platform: 'darwin', lastSeen: ago(60 * 24 * 12) },
  { id: 18, name: 'MAD-PC-002', usedBy: 'carlos.ruiz@example.com', platform: 'windows', lastSeen: ago(60 * 24 * 8) },
]

// Hourly count of devices online: busy on weekday office hours, low at night and at weekends.
export function onlineHistory(hours: number): { at: number; online: number }[] {
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const end = new Date(now)
  end.setMinutes(0, 0, 0)
  return Array.from({ length: hours + 1 }, (_, i) => {
    const at = end.getTime() - (hours - i) * 3_600_000
    const d = new Date(at)
    const weekend = d.getDay() === 0 || d.getDay() === 6
    const h = d.getHours()
    const office = h >= 8 && h < 19
    const base = weekend ? 6 : office ? 35 : h >= 19 && h < 22 ? 16 : 8
    return { at, online: Math.min(totalDevices, Math.round(base + rand() * 4)) }
  })
}
