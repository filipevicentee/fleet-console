import type { ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import type { LogEntry } from '../../api/fleet'
import { Button } from '../../components/Button'
import { CodeBlock } from '../../components/Detail'
import Modal, { ModalActions, ModalTitle } from '../../components/Modal'
import { formatDateTime } from '../../utils/format'
import { AREAS, areaOf, deviceIdOf, devicesOf, whatOf, whoOf } from './logEntries'

// One entry in full, with the way to what it was about.
export default function LogEntryDialog({ entry: e, onClose }: { entry: LogEntry; onClose: () => void }) {
  const navigate = useNavigate()
  const d = e.details ?? {}
  const devices = devicesOf(e)
  const deviceId = e.type === 'deleted_host' || e.type === 'viewed_archived_recovery_key' ? null : deviceIdOf(e)
  const run = typeof d.script_execution_id === 'string' ? d.script_execution_id : ''
  const sql = [d.query, d.query_sql].find((q): q is string => typeof q === 'string' && !!q)
  const items: [string, ReactNode][] = [
    ['When', formatDateTime(e.created_at)],
    ['Who', [whoOf(e), !e.fleet_initiated && e.actor_email !== whoOf(e) && e.actor_email].filter(Boolean).join(', ') || 'Nobody signed in'],
    ...(devices.length ? [[devices.length > 1 ? 'Devices' : 'Device', devices.join(', ')] as [string, string]] : []),
    ...(typeof d.host_serial === 'string' && d.host_serial ? [['Serial number', d.host_serial] as [string, string]] : []),
    ...(typeof d.user_email === 'string' && d.user_email ? [['Email', d.user_email] as [string, string]] : []),
    ...(typeof d.public_ip === 'string' && d.public_ip ? [['From the address', d.public_ip] as [string, string]] : []),
    ['Type', AREAS[areaOf(e)]],
  ]
  return (
    <Modal open wide onClose={onClose}>
      <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto">
        <ModalTitle><span className="wrap-anywhere">{whatOf(e)}</span></ModalTitle>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {items.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-text-3">{label}</dt>
              <dd className="min-w-0 wrap-anywhere text-text-1">{value}</dd>
            </div>
          ))}
        </dl>
        {sql && <CodeBlock text={sql} maxHeight="max-h-48" />}
      </div>
      <ModalActions>
        {run && <Button variant="outlined" size="sm" onClick={() => navigate({ to: '/script-runs/$executionId', params: { executionId: run }, search: { name: typeof d.script_name === 'string' ? d.script_name : undefined } })}>Open the run</Button>}
        {deviceId && <Button variant="outlined" size="sm" onClick={() => navigate({ to: '/devices/$id', params: { id: String(deviceId) } })}>Open the device</Button>}
        <Button size="sm" onClick={onClose}>Close</Button>
      </ModalActions>
    </Modal>
  )
}
