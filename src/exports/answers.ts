import { csv, type CsvColumn } from '../utils/csv'
import { deviceColumns, readDevices } from './devices'

export type AnswerRow = { key: string; host_id: number; device: string; row: Record<string, string> }

// The answers to a report, with whose device each came from. "names": the answers' own columns.
export async function answersCsv(rows: AnswerRow[], names: string[]) {
  const devices = new Map((await readDevices()).map((d) => [d.id, d]))
  const [, ...others] = deviceColumns<AnswerRow>((r) => devices.get(r.host_id))
  const columns: CsvColumn<AnswerRow>[] = [
    ['Device', (r) => r.device], // also of one deleted since
    ...others,
    ...names.map((name): CsvColumn<AnswerRow> => [name, (r) => r.row[name]]),
  ]
  return csv(columns, rows)
}
