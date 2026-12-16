import type { FieldDef, FormValues } from '../utils/fields'

const runsScript = (v: FormValues) => v.on_failure === 'script'
const has = (platform: string) => (v: FormValues) => runsScript(v) && (v.platform ?? []).includes(platform)

// TODO: offered from our groups API and the saved scripts once data loads.
const groupOptions: { value: number; label: string }[] = []
const scriptOptions = [{ value: 'builtin:bitlocker', label: 'BitLocker (built in)' }]

const WAITS = [
  [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [240, '4 hours'],
  [720, '12 hours'], [1440, '1 day'], [2880, '2 days'], [10080, '7 days'],
] as const

// Fleet's own fields (as on Fleet's new-policy page, without the Premium-only ones), then ours.
export const policyFields: FieldDef[] = [
  { name: 'query', label: 'Query', input: 'code', required: true, placeholder: "SELECT 1 FROM disk_encryption WHERE encrypted = 1 AND name = 'C:';" },
  { name: 'name', label: 'Name', input: 'text', required: true, maxLength: 255, placeholder: 'Add name here' },
  { name: 'description', label: 'Description', input: 'textarea', placeholder: 'Add description here.' },
  { name: 'resolution', label: 'Resolution', input: 'textarea', placeholder: 'Add resolution here.' },
  {
    name: 'platform', label: 'Platforms', input: 'checkboxes', required: true,
    options: [{ value: 'darwin', label: 'macOS' }, { value: 'windows', label: 'Windows' }],
  },
  { name: 'groups', label: 'Groups', input: 'multiselect', options: groupOptions, placeholder: 'Every device', help: 'A policy in no group applies to every device.' },
  {
    name: 'on_failure', label: 'On failure', input: 'segmented',
    options: [{ value: 'check', label: 'Check only' }, { value: 'notify', label: 'Notify' }, { value: 'script', label: 'Run a script' }],
  },
  { name: 'script_windows', label: 'Script for Windows', input: 'select', options: scriptOptions, placeholder: 'No script', showIf: has('windows') },
  { name: 'script_macos', label: 'Script for macOS', input: 'select', options: scriptOptions, placeholder: 'No script', showIf: has('darwin') },
  {
    name: 'attempts', label: 'Attempts', input: 'select', showIf: runsScript,
    options: [1, 2, 3, 4, 5].map((n) => ({ value: n, label: n === 1 ? '1 (run once)' : String(n) })),
  },
  {
    name: 'wait_minutes', label: 'Wait', input: 'select', showIf: runsScript,
    options: WAITS.map(([value, label]) => ({ value, label })),
  },
  {
    name: 'then', label: 'When the attempts are used up', input: 'segmented', showIf: runsScript,
    options: [{ value: 'notify', label: 'Notify' }, { value: 'nothing', label: 'Do nothing' }],
  },
]

export const newPolicyDefaults: FormValues = {
  platform: ['darwin', 'windows'],
  on_failure: 'check',
  attempts: 1,
  wait_minutes: 60,
  then: 'notify',
}
