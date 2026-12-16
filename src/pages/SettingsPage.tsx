import DataGrid from '../components/DataGrid'
import { settingsSections } from './settingsSections'

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-2.5 p-6">
      <h1 className="text-xl text-text-1">Settings</h1>
      <DataGrid
        rows={settingsSections}
        config={{
          icon: (s) => s.icon,
          texts: [{ key: 'title' }, { key: 'description' }],
          badges: [{ key: 'access', format: { admins: { label: 'Admins only', color: 'gray' } } }],
        }}
        getHref={(s) => `/settings/${s.id}`}
      />
    </div>
  )
}
