import type { LogEntry } from '../api/fleet'
import { AREAS, areaOf, devicesOf, whatOf, whoOf } from '../pages/logs/logEntries'
import { csv, csvTime, type CsvColumn } from '../utils/csv'

const columns: CsvColumn<LogEntry>[] = [
  ['When', (e) => csvTime(e.created_at)],
  ['Who', whoOf],
  ['Email', (e) => (e.fleet_initiated ? '' : e.actor_email)],
  ['Type', (e) => AREAS[areaOf(e)]],
  ['What', whatOf],
  ['Device', (e) => devicesOf(e).join(', ')],
]

export const logsCsv = (entries: LogEntry[]) => csv(columns, entries)
