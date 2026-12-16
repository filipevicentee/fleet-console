import GenericFormPage from '../../components/GenericFormPage'
import type { FieldDef, FormValues } from '../../utils/fields'
import { notConnected } from '../placeholder'

const on = (v: FormValues) => !!v['smtp_settings.enable_smtp']
const withLogin = (v: FormValues) => on(v) && v['smtp_settings.authentication_type'] === 'authtype_username_password'

// Fleet: Organization settings → SMTP options (domain, certificate check and STARTTLS are under Advanced).
const fields: FieldDef[] = [
  { name: 'smtp_settings.enable_smtp', label: 'Enable SMTP', input: 'checkbox' },
  { name: 'smtp_settings.sender_address', label: 'Sender address', input: 'email', required: true, placeholder: 'fleet@example.com', showIf: on },
  { name: 'smtp_settings.server', label: 'SMTP server', input: 'text', required: true, placeholder: 'smtp.gmail.com', showIf: on },
  { name: 'smtp_settings.port', label: 'Port', input: 'number', required: true, placeholder: '587', showIf: on },
  { name: 'smtp_settings.enable_ssl_tls', label: 'Use SSL/TLS to connect (recommended)', input: 'checkbox', showIf: on },
  {
    name: 'smtp_settings.authentication_type', label: 'Authentication type', input: 'select', showIf: on,
    options: [{ value: 'authtype_username_password', label: 'Username and password' }, { value: 'authtype_none', label: 'None' }],
  },
  { name: 'smtp_settings.user_name', label: 'SMTP username', input: 'text', required: true, showIf: withLogin },
  { name: 'smtp_settings.password', label: 'SMTP password', input: 'password', required: true, showIf: withLogin },
  {
    name: 'smtp_settings.authentication_method', label: 'Auth method', input: 'select', showIf: withLogin,
    options: [{ value: 'authmethod_plain', label: 'Plain' }, { value: 'authmethod_cram_md5', label: 'Cram MD5' }, { value: 'authmethod_login', label: 'Login' }],
  },
]

const defaults: FormValues = {
  'smtp_settings.enable_ssl_tls': true,
  'smtp_settings.authentication_type': 'authtype_username_password',
  'smtp_settings.authentication_method': 'authmethod_plain',
}

// TODO: PATCH /api/latest/fleet/config with smtp_settings. Fleet sends a test email on save.
export default function SmtpSettings() {
  return <GenericFormPage fields={fields} initial={defaults} onSave={notConnected} saveLabel="Save and send a test email" />
}
