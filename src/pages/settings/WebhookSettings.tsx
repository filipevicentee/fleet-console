import GenericFormPage from '../../components/GenericFormPage'
import type { FieldDef, FormValues } from '../../utils/fields'
import { notConnected } from '../placeholder'
import { check, urlProblem } from './checks'

const hostsOn = (v: FormValues) => !!v['host_status_webhook.enable_host_status_webhook']
const policiesOn = (v: FormValues) => !!v['failing_policies_webhook.enable_failing_policies_webhook']

// Fleet: Integrations → Host status alerts.
const hostFields: FieldDef[] = [
  { name: 'host_status_webhook.enable_host_status_webhook', label: 'Send an alert when part of the devices go offline', input: 'checkbox' },
  { name: 'host_status_webhook.destination_url', label: 'Destination URL', input: 'text', required: true, placeholder: 'https://server.com/example', showIf: hostsOn },
  {
    name: 'host_status_webhook.host_percentage', label: 'Percentage of devices', input: 'select', showIf: hostsOn,
    options: [1, 5, 10, 25].map((n) => ({ value: n, label: `${n}%` })),
  },
  {
    name: 'host_status_webhook.days_count', label: 'Number of days', input: 'select', showIf: hostsOn,
    options: [1, 3, 7, 14].map((n) => ({ value: n, label: n === 1 ? '1 day' : `${n} days` })),
  },
]

// Fleet: Policies → Manage automations → Other workflows → Webhook.
const policyFields: FieldDef[] = [
  { name: 'failing_policies_webhook.enable_failing_policies_webhook', label: 'Send failing policies to a webhook', input: 'checkbox' },
  {
    name: 'failing_policies_webhook.destination_url', label: 'Destination URL', input: 'text', required: true, placeholder: 'https://server.com/example', showIf: policiesOn,
  },
  // TODO: offered from the policies list once data loads.
  { name: 'failing_policies_webhook.policy_ids', label: 'Policies', input: 'multiselect', options: [], placeholder: 'Pick policies', required: true, showIf: policiesOn },
]

// TODO: PATCH /api/latest/fleet/config with webhook_settings (send both webhooks each time, as Fleet does).
const saveWith = (prefix: string, enabled: (v: FormValues) => boolean) => async (v: FormValues) => {
  if (enabled(v)) check(v, { [`${prefix}.destination_url`]: (u) => urlProblem(u, { label: 'destination URL' }) })
  return notConnected()
}

export default function WebhookSettings() {
  return (
    <>
      <GenericFormPage title="Host status alerts" fields={hostFields} initial={{ 'host_status_webhook.host_percentage': 1, 'host_status_webhook.days_count': 1 }} onSave={saveWith('host_status_webhook', hostsOn)} />
      <GenericFormPage title="Failing policies" fields={policyFields} onSave={saveWith('failing_policies_webhook', policiesOn)} />
    </>
  )
}
