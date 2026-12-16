import { parse, stringify } from 'yaml'
import { FormError, type FormValues } from '../../utils/fields'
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

// The way back: a settings form's values as the part of Fleet's configuration they change.
const SPECIAL_SAVE: Record<string, (v: unknown) => [string, unknown]> = {
  store_report_results: (v) => ['server_settings.query_reports_disabled', !v],
  live_reports: (v) => ['server_settings.live_query_disabled', !v],
  scripts: (v) => ['server_settings.scripts_disabled', !v],
  ai_features: (v) => ['server_settings.ai_features_disabled', !v],
  hosts_online_history: (v) => ['features.historical_data.uptime', !!v],
  agent_options: (v) => {
    try {
      return ['agent_options', v ? parse(String(v)) : null]
    } catch (err) {
      throw new FormError('Check the fields marked in red.', { agent_options: `Not valid YAML: ${err instanceof Error ? err.message.split('\n')[0] : err}` })
    }
  },
}

function set(obj: Record<string, unknown>, path: string, value: unknown) {
  const keys = path.split('.')
  let o = obj
  for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>
  o[keys[keys.length - 1]] = value
}

// Files (logos, certificates) are sent on their own; an empty password field means "keep the one Fleet has".
export function configPatch(values: FormValues, skip: string[] = []): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(values)) {
    if (skip.includes(name) || value instanceof File || value === null && name.endsWith('password')) continue
    if (name.endsWith('password') && value === '') continue
    if (SPECIAL_SAVE[name]) {
      const [path, v] = SPECIAL_SAVE[name](value)
      set(patch, path, v)
      continue
    }
    const [head, ...rest] = name.split('.')
    set(patch, [PREFIX[head] ?? head, ...rest].join('.'), value)
  }
  return patch
}
