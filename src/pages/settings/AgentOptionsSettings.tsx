import GenericFormPage from '../../components/GenericFormPage'
import type { FieldDef } from '../../utils/fields'
import { notConnected } from '../placeholder'

const EXAMPLE = `config:
  options:
    distributed_interval: 10
    distributed_tls_max_attempts: 3
    logger_tls_period: 10
    pack_delimiter: /
  decorators:
    load:
      - SELECT uuid AS host_uuid FROM system_info;
      - SELECT hostname AS hostname FROM system_info;
script_execution_timeout: 300`

// Fleet: Organization settings → Agent options. Fleet free has one set for every device.
const fields: FieldDef[] = [
  {
    name: 'agent_options', label: 'YAML', input: 'code', required: true, placeholder: EXAMPLE,
  },
]

// TODO: PATCH /api/latest/fleet/config with the whole agent_options object (parsed from the YAML).
export default function AgentOptionsSettings() {
  return <GenericFormPage fields={fields} onSave={notConnected} />
}
