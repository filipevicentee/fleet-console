import { saveFile } from './saveFile'

// Several files saved as one .zip, not compressed: enough for scripts, and no library is needed for it.

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
const crc32 = (bytes: Uint8Array) => (bytes.reduce((crc, b) => CRC[(crc ^ b) & 0xff] ^ (crc >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0

// Numbers of 2 or 4 bytes, the lowest byte first.
const pack = (...fields: [value: number, size: 2 | 4][]) => fields.flatMap(([value, size]) => Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 0xff))

export type ZipFile = { name: string; bytes: Uint8Array; at: Date }

export function zip(files: ZipFile[]) {
  const parts: Uint8Array[] = []
  const list: Uint8Array[] = []
  const add = (to: Uint8Array[], ...bytes: (number[] | Uint8Array)[]) => to.push(...bytes.map((b) => Uint8Array.from(b)))
  const size = (of: Uint8Array[]) => of.reduce((sum, p) => sum + p.length, 0)
  for (const { name, bytes, at } of files) {
    const title = new TextEncoder().encode(name.replace(/[\\/]/g, '_'))
    const start = size(parts)
    const about = pack(
      [20, 2], // the zip version needed to unpack it
      [0x0800, 2], // names are UTF-8
      [0, 2], // not compressed
      [(at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1), 2],
      [((at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate(), 2],
      [crc32(bytes), 4],
      [bytes.length, 4],
      [bytes.length, 4],
      [title.length, 2],
      [0, 2],
    )
    add(parts, pack([0x04034b50, 4]), about, title, bytes)
    add(list, pack([0x02014b50, 4], [20, 2]), about, pack([0, 2], [0, 2], [0, 2], [0, 4], [start, 4]), title)
  }
  add(list, pack([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size(list), 4], [size(parts), 4], [0, 2]))
  return [...parts, ...list]
}

export const saveZip = (name: string, files: ZipFile[]) => saveFile(name, new Blob(zip(files) as BlobPart[]), 'application/zip')
