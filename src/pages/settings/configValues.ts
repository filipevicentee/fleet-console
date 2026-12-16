import { stringify } from 'yaml'
import type { FleetConfig } from '../../api/fleet'

// Where each settings field lives in Fleet's configuration, when it is not simply the field's own name.
// Fleet keeps several switches the other way round ("…_disabled").
const SPECIAL: Record<string, (c: FleetConfig) => unknown> = {
  store_report_results: (c) => !get(c, 'server_settings.query_reports_disabled'),
  live_reports: (c) => !get(c, 'server_settings.live_query_disabled'),
  scripts: (c) => !get(c, 'server_settings.scripts_disabled'),
  ai_features: (c) => !get(c, 'server_settings.ai_features_disabled'),
  hosts_online_history: (c) => get(c, 'features.historical_data.uptime') ?? true,
  agent_options: (c) => (c.agent_options ? stringify(c.agent_options) : ''),
}
const PREFIX: Record<string, string> = {
  host_status_webhook: 'webhook_settings.host_status_webhook',
  failing_policies_webhook: 'webhook_settings.failing_policies_webhook',
}

function get(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj)
}

export function configValue(config: FleetConfig, name: string): unknown {
  if (SPECIAL[name]) return SPECIAL[name](config)
  const [head, ...rest] = name.split('.')
  return get(config, [PREFIX[head] ?? head, ...rest].join('.'))
}
