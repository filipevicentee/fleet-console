import ConfigForm from './ConfigForm'
import type { FieldDef, FormValues } from '../../utils/fields'
import { patchConfig, uploadLogo } from '../../api/actions'
import { configPatch } from './configValues'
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

// The logos go to Fleet's logo upload, one by one, after the rest.
async function saveInfo(v: FormValues) {
  check(v, { 'org_info.contact_url': (u) => urlProblem(u, { label: 'support URL' }) })
  await patchConfig(configPatch(v, ['logo_light', 'logo_dark']))
  if (v.logo_light instanceof File) await uploadLogo(v.logo_light, 'light')
  if (v.logo_dark instanceof File) await uploadLogo(v.logo_dark, 'dark')
}

async function saveAddress(v: FormValues) {
  check(v, { 'server_settings.server_url': (u) => urlProblem(u, { label: 'web address' }) })
  await patchConfig(configPatch(v))
}

export default function OrganizationSettings() {
  return (
    <>
      <ConfigForm title="Organization info" fields={infoFields} onSave={saveInfo} />
      <ConfigForm title="Fleet web address" fields={addressFields} onSave={saveAddress} />
    </>
  )
}
