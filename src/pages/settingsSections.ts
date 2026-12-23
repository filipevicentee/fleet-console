import { Archive, Building2, FileCog, KeyRound, MonitorCog, ShieldAlert, Settings2, ShieldCheck, Ticket, UsersRound, Webhook, type LucideIcon } from 'lucide-react'
import type { Access } from '../utils/access'

export type SettingsSection = {
  id: string // its address: /settings/<id>
  title: string
  description: string
  icon: LucideIcon
  access: Access // who may open it; the others are not shown its card
}

// Fleet's own settings (free tier) plus our fork's.
export const settingsSections: SettingsSection[] = [
  { id: 'organization', title: 'Organization', description: "Name, logo, and the web address devices use to reach Fleet.", icon: Building2, access: 'admins' },
  { id: 'users', title: 'Users', description: 'Who can sign in to Fleet, and their roles.', icon: UsersRound, access: 'admins' },
  { id: 'sso', title: 'Single sign-on', description: 'Sign in to Fleet with Google Workspace.', icon: KeyRound, access: 'admins' },
  { id: 'enroll-secrets', title: 'Enroll', description: 'Enroll secrets, the group each puts devices in, and the command that builds an installer.', icon: Ticket, access: 'editors' },
  { id: 'mdm', title: 'MDM', description: "Apple's push certificate and Windows MDM.", icon: ShieldCheck, access: 'admins' },
  { id: 'profiles', title: 'Configuration profiles', description: 'Files that set up macOS and Windows over MDM.', icon: FileCog, access: 'admins' },
  { id: 'agent-protection', title: 'Agent protection', description: 'Windows: put the agent back when someone removes it, and keep MDM connected.', icon: ShieldAlert, access: 'admins' },
  { id: 'agent-options', title: 'Agent options', description: 'How often agents check in, and how long a script may run.', icon: MonitorCog, access: 'admins' },
  { id: 'webhooks', title: 'Webhooks', description: 'Alerts when devices go offline, and failing policies sent elsewhere.', icon: Webhook, access: 'admins' },
  { id: 'recovery-keys', title: 'Recovery key archive', description: 'BitLocker keys of devices deleted from Fleet.', icon: Archive, access: 'admins' },
  { id: 'advanced', title: 'Advanced', description: 'Removing old devices, live reports and activity clean-up.', icon: Settings2, access: 'admins' },
]
