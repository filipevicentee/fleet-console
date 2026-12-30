import { Circle, CircleCheck, CircleDashed, PackageCheck, Pencil, UserPen } from 'lucide-react'
import type { ChecklistItem, Onboarding } from '../../api/fleet'
import Badge from '../../components/Badge'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import { showOnboardingWindow, type HandOverDevice } from '../../utils/feedback'
import { formatDate } from '../../utils/format'
import { handOverDay, handOverSoon, progress } from '../../utils/onboarding'

const ICONS = { done: CircleCheck, open: Circle, unknown: CircleDashed }

function Item({ item, editable, onUsedBy }: { item: ChecklistItem; editable: boolean; onUsedBy: () => void }) {
  const done = item.state === 'done'
  const Icon = ICONS[item.state]
  return (
    <li className="flex items-start gap-3 py-2 text-sm">
      <span className="flex h-5 w-4 shrink-0 items-center justify-center">
        <Icon role="img" aria-label={done ? 'Done' : item.state === 'open' ? 'Open' : 'Not checked yet'} className={`size-4 ${done ? 'text-green-600' : 'text-text-3'}`} strokeWidth={1.5} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-text-1">{item.name}</span>
        {item.detail && <span className="wrap-break-word text-text-3">{item.detail}</span>}
      </span>
      {item.key === 'used_by' && !done && editable && <button type="button" onClick={onUsedBy} className="cursor-pointer text-accent transition hover:text-accent-hover">Add</button>}
    </li>
  )
}

// Only while the device is being set up. It can be handed over whatever is still open.
export default function OnboardingCard({ device, onboarding, group, windows, editable, onUsedBy }: {
  device: HandOverDevice
  onboarding: Onboarding
  group: string
  windows: boolean
  editable: boolean
  onUsedBy: () => void
}) {
  const { ready, text } = progress(onboarding)
  const soon = handOverSoon(onboarding)
  const day = handOverDay(onboarding)
  return (
    <Card
      title={`Onboarding · ${ready ? 'Ready' : text}`}
      controls={
        editable && (
          <div className="flex gap-2">
            {windows && <Button variant="outlined" size="sm" icon={<UserPen />} onClick={() => showOnboardingWindow({ kind: 'name', hostId: device.id })}>Change name</Button>}
            <Button size="sm" icon={<PackageCheck />} onClick={() => showOnboardingWindow({ kind: 'hand_over', devices: [device] })}>Hand over</Button>
          </div>
        )
      }
    >
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs text-text-3">Hand-over date</dt>
          <dd className="flex min-h-6 items-center gap-2 text-sm text-text-1">
            {day || 'Not set'}
            {soon && <Badge color={soon.color}>{soon.label}</Badge>}
            {editable && (
              <button type="button" aria-label="Change the hand-over date" onClick={() => showOnboardingWindow({ kind: 'date', hostIds: [device.id] })} className="flex size-6 cursor-pointer items-center justify-center rounded-md text-text-3 transition hover:bg-hover hover:text-text-1">
                <Pencil className="size-3.5" strokeWidth={1.5} />
              </button>
            )}
          </dd>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs text-text-3">Group</dt>
          <dd className="flex min-h-6 items-center text-sm text-text-1"><span className="truncate">{group}</span></dd>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs text-text-3">Added</dt>
          <dd className="flex min-h-6 items-center text-sm text-text-1">{formatDate(onboarding.added_at)}</dd>
        </div>
      </dl>
      <ul className="-my-1 flex flex-col divide-y divide-border">
        {onboarding.checklist.map((item) => <Item key={item.key} item={item} editable={editable} onUsedBy={onUsedBy} />)}
      </ul>
    </Card>
  )
}
