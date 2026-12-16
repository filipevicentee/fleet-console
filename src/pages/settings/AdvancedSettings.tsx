import GenericFormPage from '../../components/GenericFormPage'
import type { FieldDef, FormValues } from '../../utils/fields'
import { notConnected } from '../placeholder'
import { urlProblem, check } from './checks'

// Fleet: Organization settings → Advanced options and Usage statistics (Premium-only options left out).
// Fleet stores several of these the other way round ("…_disabled"): turn them over when saving.
const lifecycle: FieldDef[] = [
  { name: 'host_expiry_settings.host_expiry_enabled', label: 'Remove devices that stop checking in', input: 'checkbox' },
  { name: 'host_expiry_settings.host_expiry_window', label: 'Days without contact', input: 'number', required: true, placeholder: '30', showIf: (v) => !!v['host_expiry_settings.host_expiry_enabled'] },
]

const retention: FieldDef[] = [
  { name: 'activity_expiry_settings.activity_expiry_enabled', label: 'Delete old activities', input: 'checkbox' },
  {
    name: 'activity_expiry_settings.activity_expiry_window', label: 'Max activity age', input: 'select', showIf: (v) => !!v['activity_expiry_settings.activity_expiry_enabled'],
    options: [30, 60, 90].map((n) => ({ value: n, label: `${n} days` })),
  },
  { name: 'store_report_results', label: 'Store report results', input: 'checkbox', help: 'Turning this off deletes every report result kept in Fleet.' },
  { name: 'hosts_online_history', label: 'Keep hourly "devices online" history', input: 'checkbox' },
]

const features: FieldDef[] = [
  { name: 'live_reports', label: 'Live reports', input: 'checkbox' },
  { name: 'scripts', label: 'Script execution', input: 'checkbox', help: 'Off also stops our built-in scripts (BitLocker, lock, erase, passwords, app installs).' },
  { name: 'ai_features', label: 'Generative AI', input: 'checkbox' },
  { name: 'server_settings.enable_analytics', label: 'Send anonymous usage statistics to Fleet', input: 'checkbox' },
]

const server: FieldDef[] = [
  { name: 'sso_settings.sso_server_url', label: 'SSO user URL', input: 'text', placeholder: 'https://' },
  { name: 'mdm.apple_server_url', label: 'Apple MDM server URL', input: 'text', placeholder: 'https://', help: 'Changing it makes every Mac turn MDM off and on again.' },
  { name: 'smtp_settings.domain', label: 'SMTP HELO domain', input: 'text' },
  { name: 'smtp_settings.verify_ssl_certs', label: 'Verify SSL certificates', input: 'checkbox' },
  { name: 'smtp_settings.enable_start_tls', label: 'Enable STARTTLS', input: 'checkbox' },
]

// TODO: PATCH /api/latest/fleet/config. Turning a history setting off asks first.
async function saveServer(v: FormValues) {
  check(v, {
    'sso_settings.sso_server_url': (u) => urlProblem(u, { label: 'SSO user URL' }),
    'mdm.apple_server_url': (u) => urlProblem(u, { label: 'MDM server URL' }),
  })
  return notConnected()
}

export default function AdvancedSettings() {
  return (
    <>
      <GenericFormPage title="Device lifecycle" fields={lifecycle} initial={{ 'host_expiry_settings.host_expiry_window': 30 }} onSave={notConnected} />
      <GenericFormPage title="Activity and data" fields={retention} initial={{ 'activity_expiry_settings.activity_expiry_window': 30, store_report_results: true, hosts_online_history: true }} onSave={notConnected} />
      <GenericFormPage title="Features" fields={features} initial={{ live_reports: true, scripts: true, ai_features: true }} onSave={notConnected} />
      <GenericFormPage title="Server and email" fields={server} initial={{ 'smtp_settings.verify_ssl_certs': true, 'smtp_settings.enable_start_tls': true }} onSave={saveServer} />
    </>
  )
}
