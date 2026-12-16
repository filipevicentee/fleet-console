// Placeholder data for the devices list and a device's page, until they read from Fleet.
const now = Date.now()
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()

export type Platform = 'windows' | 'darwin'
export type DeviceStatus = 'online' | 'offline' | 'new' | 'missing'

export type DeviceRow = {
  id: number
  display_name: string
  platform: Platform
  group: string | null
  used_by: string | null
  status: DeviceStatus
  seen_time: string
}

export const sampleDevices: DeviceRow[] = [
  { id: 4, display_name: 'PC-1', platform: 'windows', group: 'Lisbon Office', used_by: 'filipe@example.com', status: 'online', seen_time: ago(2) },
  { id: 5, display_name: 'LIS-PC-014', platform: 'windows', group: 'Lisbon Office', used_by: 'rui.matos@example.com', status: 'online', seen_time: ago(4) },
  { id: 7, display_name: 'LIS-PC-007', platform: 'windows', group: 'Lisbon Office', used_by: 'marta.reis@example.com', status: 'offline', seen_time: ago(140) },
  { id: 11, display_name: 'LIS-PC-011', platform: 'windows', group: 'Lisbon Office', used_by: 'ana.silva@example.com', status: 'online', seen_time: ago(1) },
  { id: 12, display_name: 'FAR-PC-004', platform: 'windows', group: 'Faro Depot', used_by: 'rita.lopes@example.com', status: 'missing', seen_time: ago(60 * 24 * 23) },
  { id: 20, display_name: 'MAD-MAC-003', platform: 'darwin', group: 'Madrid Office', used_by: 'lucia.gomez@example.com', status: 'online', seen_time: ago(6) },
  { id: 22, display_name: 'POR-MAC-002', platform: 'darwin', group: 'Porto Depot', used_by: 'joao.costa@example.com', status: 'offline', seen_time: ago(60 * 20) },
  { id: 31, display_name: 'LIS-MAC-009', platform: 'darwin', group: null, used_by: null, status: 'missing', seen_time: ago(60 * 24 * 12) },
  { id: 33, display_name: 'LIS-MAC-012', platform: 'darwin', group: null, used_by: null, status: 'new', seen_time: ago(60 * 7) },
]

export type PolicyResult = { id: number; name: string; result: 'pass' | 'fail' | null; builtin?: boolean }
export type Software = { name: string; version: string; source: string }
export type Run = { id: number; script: string; started_by: string; queued_at: string; result: string; failed?: boolean }

export type DeviceDetails = DeviceRow & {
  original_name: string
  serial: string
  model: string
  os: string
  processor: string
  memory_gb: number
  disk_free_gb: number
  disk_total_gb: number
  ip: string
  mdm: 'on' | 'off'
  agent: string
  enrolled_at: string
  accounts: string[] // local accounts Fleet's inventory reports, Windows' own left out
  recovery_key: { key_id: string; key: string; stored_at: string } | null
  policies: PolicyResult[]
  software: Software[]
  runs: Run[]
}

const windowsPolicies: PolicyResult[] = [
  { id: 1, name: 'BitLocker is on (C:)', result: 'pass', builtin: true },
  { id: 4, name: 'Recovery key is stored in Fleet (C:)', result: 'pass', builtin: true },
  { id: 6, name: 'Standard users only', result: 'fail' },
  { id: 8, name: 'Windows is up to date', result: 'pass' },
]

const macPolicies: PolicyResult[] = [
  { id: 9, name: 'MDM is turned on', result: 'fail' },
  { id: 10, name: 'FileVault is on', result: null },
  { id: 6, name: 'Standard users only', result: 'pass' },
]

const software: Software[] = [
  ['Google Chrome', '131.0.6778.140', 'Program'],
  ['Microsoft Edge', '131.0.2903.112', 'Program'],
  ['Slack', '4.41.105', 'Program'],
  ['Microsoft 365 Apps for business', '16.0.18227.20162', 'Program'],
  ['Zoom Workplace', '6.3.0', 'Program'],
  ['7-Zip', '24.09', 'Program'],
  ['Adobe Acrobat Reader', '24.005.20320', 'Program'],
  ['Notion', '4.2.0', 'Program'],
  ['Visual C++ 2015-2022 Redistributable', '14.42.34433', 'Program'],
  ['Fleet osquery', '5.15.0', 'Program'],
  ['Google Chrome extension: Google Docs Offline', '1.85.1', 'Browser extension'],
  ['WinRAR', '7.01', 'Program'],
].map(([name, version, source]) => ({ name, version, source }))

const runs: Run[] = [
  { id: 41, script: 'BitLocker (built-in)', started_by: 'Policy: Recovery key is stored in Fleet (C:)', queued_at: ago(60 * 24 * 4), result: 'Ran' },
  { id: 40, script: 'Change password (built-in)', started_by: 'it.admin@example.com', queued_at: ago(60 * 9), result: 'Ran' },
  { id: 39, script: 'restart-print-spooler.ps1', started_by: 'it.admin@example.com', queued_at: ago(60 * 24 * 3), result: 'Failed (exit code 1)', failed: true },
]

export function sampleDevice(id: number): DeviceDetails | null {
  const row = sampleDevices.find((d) => d.id === id)
  if (!row) return null
  const mac = row.platform === 'darwin'
  return {
    ...row,
    original_name: mac ? `${row.display_name.replace(/-/g, '')}-MacBook-Air` : 'DESKTOP-B4DHO95',
    serial: mac ? 'C02FK1ZXQ6L4' : '5CD4141H7Q',
    model: mac ? 'MacBook Air (M3, 2024)' : 'HP ProBook 440 G11',
    os: mac ? 'macOS 15.2' : 'Windows 11 Pro 24H2 (26100.2605)',
    processor: mac ? 'Apple M3' : 'Intel Core Ultra 5 125U',
    memory_gb: 16,
    disk_free_gb: mac ? 182 : 311,
    disk_total_gb: mac ? 256 : 476,
    ip: '192.168.5.41',
    mdm: mac && row.id === 20 ? 'off' : 'on',
    agent: 'fleetd 1.40.1',
    enrolled_at: ago(60 * 24 * 16),
    accounts: mac ? [] : ['user', 'itadmin'],
    recovery_key: mac
      ? null
      : { key_id: '3F2A9C1E-7B4D-4E8A-9C21-5D6F8A0B1C2D', key: '412863-095810-337293-610434-548911-206668-470129-155034', stored_at: ago(60 * 24 * 4) },
    policies: mac ? macPolicies : windowsPolicies,
    software: mac ? software.filter((s) => !/Visual C|WinRAR|7-Zip/.test(s.name)) : software,
    runs: mac ? [] : runs,
  }
}
