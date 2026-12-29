import { isoToLocalInput } from './format'
import { saveFile } from './saveFile'

// A file's column: its heading, and what a row has there.
export type CsvColumn<T> = [heading: string, value: (row: T) => string | number | null | undefined]

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v)
  // Quote everything, and defuse cells a spreadsheet would read as a formula. A plain number like -1 is none.
  return `"${(/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+([.,]\d+)?$/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
}

export const csv = <T>(columns: CsvColumn<T>[], rows: T[]) =>
  [columns.map(([heading]) => heading), ...rows.map((row) => columns.map(([, value]) => value(row)))].map((line) => line.map(cell).join(',')).join('\r\n')

// The mark in front tells Excel that the file is UTF-8: without it, "João" comes out garbled.
export const saveCsv = (name: string, text: string) => saveFile(name, `\uFEFF${text}`, 'text/csv;charset=utf-8')

// "2026-12-29 14:30": sorts as it is, and every spreadsheet knows it for a time. Fleet writes "never" as the year 1 or 2000.
export const csvTime = (iso?: string | null) => (iso && new Date(iso).getFullYear() > 2000 ? isoToLocalInput(iso).replace('T', ' ') : '')
