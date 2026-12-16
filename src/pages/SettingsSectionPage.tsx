import type { ComponentType } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import NewItemPage from '../components/NewItemPage'
import AdvancedSettings from './settings/AdvancedSettings'
import AgentOptionsSettings from './settings/AgentOptionsSettings'
import MdmSettings from './settings/MdmSettings'
import OrganizationSettings from './settings/OrganizationSettings'
import SmtpSettings from './settings/SmtpSettings'
import SsoSettings from './settings/SsoSettings'
import WebhookSettings from './settings/WebhookSettings'
import { settingsSections } from './settingsSections'

const route = getRouteApi('/settings/$section')

// Sections that are forms; Users, Enroll secrets and the key archive are lists with their own routes.
const FORMS: Record<string, ComponentType> = {
  organization: OrganizationSettings,
  sso: SsoSettings,
  smtp: SmtpSettings,
  'agent-options': AgentOptionsSettings,
  mdm: MdmSettings,
  webhooks: WebhookSettings,
  advanced: AdvancedSettings,
}

export default function SettingsSectionPage() {
  const { section } = route.useParams()
  const found = settingsSections.find((s) => s.id === section)
  const Form = FORMS[section]

  return (
    <NewItemPage parent={{ label: 'Settings', to: '/settings' }} title={found?.title ?? 'Page not found'}>
      {Form ? <Form /> : <p className="text-sm text-text-3">There is no such settings page.</p>}
    </NewItemPage>
  )
}
