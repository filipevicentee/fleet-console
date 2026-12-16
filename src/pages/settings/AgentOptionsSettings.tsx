import ConfigForm from './ConfigForm'
import type { FieldDef } from '../../utils/fields'
import { patchConfig } from '../../api/actions'
import { configPatch } from './configValues'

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

// Fleet checks the options and refuses ones it does not know.
export default function AgentOptionsSettings() {
  return <ConfigForm fields={fields} onSave={(v) => patchConfig(configPatch(v))} />
}
