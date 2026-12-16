import GenericFormPage from '../../components/GenericFormPage'
import type { FieldDef, FormValues } from '../../utils/fields'
import { notConnected } from '../placeholder'
import { check, urlProblem } from './checks'

// Fleet: Organization settings → Organization info, Fleet web address.
const infoFields: FieldDef[] = [
  { name: 'org_info.org_name', label: 'Organization name', input: 'text', required: true },
  {
    name: 'org_info.contact_url', label: 'Organization support URL', input: 'text', required: true, placeholder: 'https://fleetdm.com/company/contact',
  },
  { name: 'logo_light', label: 'Organization logo (light mode)', input: 'file', accept: 'image/*', placeholder: 'No logo' },
  { name: 'logo_dark', label: 'Organization logo (dark mode)', input: 'file', accept: 'image/*', placeholder: 'No logo' },
]

const addressFields: FieldDef[] = [
  {
    name: 'server_settings.server_url', label: 'Fleet web address', input: 'text', required: true, placeholder: 'https://fleet.example.com',
  },
]

// TODO: PATCH /api/latest/fleet/config with org_info; logos go to Fleet's logo API one by one afterwards.
async function saveInfo(v: FormValues) {
  check(v, { 'org_info.contact_url': (u) => urlProblem(u, { label: 'support URL' }) })
  return notConnected()
}

// TODO: PATCH /api/latest/fleet/config with server_settings.server_url.
async function saveAddress(v: FormValues) {
  check(v, { 'server_settings.server_url': (u) => urlProblem(u, { label: 'web address' }) })
  return notConnected()
}

export default function OrganizationSettings() {
  return (
    <>
      <GenericFormPage title="Organization info" fields={infoFields} onSave={saveInfo} />
      <GenericFormPage title="Fleet web address" fields={addressFields} onSave={saveAddress} />
    </>
  )
}
