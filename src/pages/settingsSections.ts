import { Archive, Building2, KeyRound, Mail, MonitorCog, Settings2, ShieldCheck, Ticket, UsersRound, Webhook, type LucideIcon } from 'lucide-react'

export type SettingsSection = {
  id: string // its address: /settings/<id>
  title: string
  description: string
  icon: LucideIcon
  access?: 'admins'
}

// Fleet's own settings (free tier) plus our fork's.
export const settingsSections: SettingsSection[] = [
  { id: 'organization', title: 'Organization', description: "Name, logo, and the web address devices use to reach Fleet.", icon: Building2 },
  { id: 'users', title: 'Users', description: 'Who can sign in to Fleet, and their roles.', icon: UsersRound, access: 'admins' },
  { id: 'sso', title: 'Single sign-on', description: 'Sign in to Fleet with Google Workspace.', icon: KeyRound, access: 'admins' },
  { id: 'smtp', title: 'Email', description: 'How Fleet sends invitations and password resets.', icon: Mail },
  { id: 'enroll-secrets', title: 'Enroll secrets', description: 'What agents enroll with, and the group each puts devices in.', icon: Ticket },
  { id: 'agent-options', title: 'Agent options', description: 'How often agents check in, and how long a script may run.', icon: MonitorCog },
  { id: 'mdm', title: 'MDM', description: "Apple's push certificate and Windows MDM.", icon: ShieldCheck, access: 'admins' },
  { id: 'webhooks', title: 'Webhooks', description: 'Alerts when devices go offline, and failing policies sent elsewhere.', icon: Webhook },
  { id: 'recovery-keys', title: 'Recovery key archive', description: 'BitLocker keys of devices deleted from Fleet.', icon: Archive, access: 'admins' },
  { id: 'advanced', title: 'Advanced', description: 'Removing old devices, live reports and activity clean-up.', icon: Settings2 },
]
