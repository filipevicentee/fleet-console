import type { PolicyRow } from '../lists/policies'
import { csv, csvTime, type CsvColumn } from '../utils/csv'
import { deviceColumns, readDevices, type FullDevice } from './devices'

type Line = { policy: string; result: string; device?: FullDevice; fix?: string | null }

// Failing first: those are the ones to act on.
const RESULTS = [['fail', 'Failing'], ['', 'No answer yet'], ['pass', 'Passing']] as const

const columns: CsvColumn<Line>[] = [
  ['Policy', (l) => l.policy],
  ['Result', (l) => l.result],
  ...deviceColumns<Line>((l) => l.device),
  ['Platform', (l) => l.device?.platform_label],
  ['Last checked', (l) => (l.result === 'No answer yet' ? '' : csvTime(l.device?.policy_updated_at))],
  ['Last contact', (l) => csvTime(l.device?.seen_time)],
  ['How to fix it', (l) => (l.result === 'Failing' ? l.fix : '')],
]

// A row for every device a policy applies to.
export async function policiesCsv(wanted: PolicyRow[]) {
  const devices = await readDevices({ populate_policies: true })
  const lines = wanted.flatMap((p): Line[] => {
    const answers = devices.flatMap((device) => (device.policies ?? []).filter((a) => a.id === p.id).map((a) => ({ device, answer: a })))
    if (!answers.length) return [{ policy: p.name, result: 'Applies to no device' }]
    return RESULTS.flatMap(([response, result]) =>
      answers.filter(({ answer }) => (answer.response || '') === response).map(({ device, answer }) => ({ policy: p.name, result, device, fix: answer.resolution })),
    )
  })
  return csv(columns, lines)
}
