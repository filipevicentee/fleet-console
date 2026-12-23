import type { ComponentType } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { useConfig } from '../api/fleet'
import NewItemPage from '../components/NewItemPage'
import PageLoading from '../components/PageLoading'
import NotFound from '../components/NotFound'
import AdvancedSettings from './settings/AdvancedSettings'
import AgentOptionsSettings from './settings/AgentOptionsSettings'
import AgentProtectionSettings from './settings/AgentProtectionSettings'
import MdmSettings from './settings/MdmSettings'
import OrganizationSettings from './settings/OrganizationSettings'
import SsoSettings from './settings/SsoSettings'
import WebhookSettings from './settings/WebhookSettings'
import { settingsSections } from './settingsSections'

const route = getRouteApi('/settings/$section')

// Sections that are forms; Users, Enroll, Configuration profiles and the key archive are lists with their own routes.
const FORMS: Record<string, ComponentType> = {
  organization: OrganizationSettings,
  sso: SsoSettings,
  mdm: MdmSettings,
  'agent-protection': AgentProtectionSettings,
  'agent-options': AgentOptionsSettings,
  webhooks: WebhookSettings,
  advanced: AdvancedSettings,
}

export default function SettingsSectionPage() {
  const { section } = route.useParams()
  const found = settingsSections.find((s) => s.id === section)
  const Form = FORMS[section]
  const config = useConfig()
  // Every settings form starts from Fleet's settings: wait for them once, for the whole page.
  if (Form && config.isPending) return <PageLoading />

  if (!Form) return <NotFound crumb={{ label: 'Settings', to: '/settings' }} title="No such settings page" />

  return (
    <NewItemPage parent={{ label: 'Settings', to: '/settings' }} title={found?.title ?? 'Page not found'}>
      <Form />
    </NewItemPage>
  )
}
