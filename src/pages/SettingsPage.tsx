import { useMe } from '../api/auth'
import DataGrid from '../components/DataGrid'
import { allows } from '../utils/access'
import { settingsSections } from './settingsSections'

export default function SettingsPage() {
  const { data: me } = useMe()
  return (
    <div className="flex flex-col gap-2.5 p-6">
      <h1 className="text-xl text-text-1">Settings</h1>
      <DataGrid
        rows={settingsSections.filter((s) => allows(s.access, me))}
        config={{
          icon: (s) => s.icon,
          texts: [{ key: 'title' }, { key: 'description' }],
          badges: [{ key: 'access', format: { admins: { label: 'Admins only', color: 'gray' }, editors: { label: 'Admins and maintainers', color: 'gray' } } }],
        }}
        getHref={(s) => `/settings/${s.id}`}
      />
    </div>
  )
}
