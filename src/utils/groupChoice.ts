import type { Option } from './fields'

// Which devices a policy or an app is for. Nothing picked = every device, in a group or not. 0 stands for
// the devices that are in no group, on our server too (group ids start at 1).
export const NO_GROUP = 0
const NO_GROUP_LABEL = 'Devices with no group'
export const EVERY_DEVICE = 'Every device'

type Groups = { id: number; name: string }[] | null | undefined // not loaded yet: only the fixed choice

export const groupOptions = (groups: Groups): Option[] => [
  { value: NO_GROUP, label: NO_GROUP_LABEL },
  ...(groups ?? []).map((g) => ({ value: g.id, label: g.name })),
]

// The names of what was picked, in the picker's order. A group that no longer exists has none.
export const groupNames = (ids: number[], groups: Groups): string[] =>
  groupOptions(groups).filter((o) => ids.includes(Number(o.value))).map((o) => o.label)

// The same choice as a filter: "every device" is a value of its own there.
export const EVERY = 'every'
export const groupFilterOptions = (groups: Groups) => [
  { value: EVERY, label: EVERY_DEVICE },
  ...groupOptions(groups).map((o) => ({ value: String(o.value), label: o.label })),
]
