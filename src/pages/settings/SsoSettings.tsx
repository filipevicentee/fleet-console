import GenericFormPage from '../../components/GenericFormPage'
import type { FieldDef, FormValues } from '../../utils/fields'
import { notConnected } from '../placeholder'
import { check, urlProblem } from './checks'

const on = (v: FormValues) => !!v['sso_settings.enable_sso']

// Fleet: Integrations → Authentication (SSO), "Fleet users" tab. End-user SSO and JIT provisioning are Premium.
const fields: FieldDef[] = [
  { name: 'sso_settings.enable_sso', label: 'Enable single sign-on', input: 'checkbox' },
  { name: 'sso_settings.idp_name', label: 'Identity provider name', input: 'text', required: true, placeholder: 'Google', showIf: on },
  { name: 'sso_settings.entity_id', label: 'Entity ID', input: 'text', required: true, placeholder: 'fleet', showIf: on },
  { name: 'sso_settings.idp_image_url', label: 'IdP image URL', input: 'text', placeholder: 'https://', showIf: on },
  { name: 'sso_settings.metadata', label: 'Metadata', input: 'code', showIf: on },
  { name: 'sso_settings.metadata_url', label: 'Metadata URL', input: 'text', placeholder: 'https://', showIf: on },
  { name: 'sso_settings.enable_sso_idp_login', label: 'Allow sign-in started from the identity provider', input: 'checkbox', showIf: on },
]

// TODO: PATCH /api/latest/fleet/config with sso_settings (values trimmed).
async function save(v: FormValues) {
  if (on(v)) {
    check(v, {
      'sso_settings.metadata_url': (u, all) =>
        !String(u ?? '').trim() && !String(all['sso_settings.metadata'] ?? '').trim() ? 'Enter metadata or a metadata URL.' : urlProblem(u, { label: 'metadata URL' }),
      'sso_settings.idp_image_url': (u) => urlProblem(u, { label: 'image URL' }),
    })
  }
  return notConnected()
}

export default function SsoSettings() {
  return <GenericFormPage fields={fields} onSave={save} />
}
