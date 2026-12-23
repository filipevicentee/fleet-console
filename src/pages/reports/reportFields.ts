import type { ReportValues } from '../../api/actions'
import type { FieldDef } from '../../utils/fields'

export const reportFields: FieldDef[] = [
  { name: 'name', label: 'Name', input: 'text', required: true, maxLength: 255, placeholder: 'Who is signed in' },
  { name: 'description', label: 'Description', input: 'textarea', placeholder: 'What it tells you.' },
  {
    name: 'platform', label: 'Platforms', input: 'checkboxes', required: true,
    options: [{ value: 'darwin', label: 'macOS' }, { value: 'windows', label: 'Windows' }],
  },
  { name: 'query', label: 'Question (SQL)', input: 'code', required: true, placeholder: 'SELECT name, version FROM programs;', help: "Written in osquery's SQL, like a policy. A policy only says pass or fail, a report shows the rows." },
]

const both = ['darwin', 'windows']

// To start from: osquery's tables are the same on every device of a platform.
export const EXAMPLES: ReportValues[] = [
  {
    name: 'Who is signed in', platform: both, description: 'The accounts signed in right now, and since when.',
    query: "SELECT user AS account, type, datetime(time, 'unixepoch', 'localtime') AS since\nFROM logged_in_users\nWHERE type IN ('active', 'disconnected', 'user');",
  },
  {
    name: 'Local administrators', platform: both, description: 'Every account that is an administrator of its device. 544 is the administrators group on Windows, 80 on a Mac.',
    query: "SELECT u.username AS account, g.groupname AS admin_group\nFROM users u\nJOIN user_groups ug ON ug.uid = u.uid\nJOIN groups g ON g.gid = ug.gid\nWHERE g.gid IN (544, 80);",
  },
  {
    name: 'Is a program running', platform: both, description: 'Put the name of the program in place of "slack".',
    query: "SELECT name, path\nFROM processes\nWHERE name LIKE '%slack%'\nGROUP BY path;",
  },
  {
    name: 'Programs that start by themselves', platform: both, description: 'What starts when the device or a person signs in.',
    query: 'SELECT name, path, username AS account\nFROM startup_items;',
  },
  {
    name: 'Chrome extensions', platform: both, description: 'Extensions in Chrome, Edge and other browsers built on Chrome.',
    query: 'SELECT u.username AS account, e.name, e.version, e.browser_type AS browser\nFROM users u\nCROSS JOIN chrome_extensions e USING (uid);',
  },
  {
    name: 'Time since the last restart', platform: both, description: 'Devices that have not restarted for a long time miss updates.',
    query: 'SELECT days, hours\nFROM uptime;',
  },
  {
    name: 'Battery health', platform: both, description: 'What the battery still holds against what it held when new.',
    query: 'SELECT percent_remaining, max_capacity, designed_capacity, cycle_count\nFROM battery;',
  },
  {
    name: 'Windows updates installed', platform: ['windows'], description: 'The updates each PC has, with the day they were installed.',
    query: 'SELECT hotfix_id, description, installed_on\nFROM patches;',
  },
  {
    name: 'Antivirus and firewall', platform: ['windows'], description: 'What Windows says about its antivirus and firewall.',
    query: 'SELECT type, name, state, signatures_up_to_date\nFROM windows_security_products;',
  },
]
