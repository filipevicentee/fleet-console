import { isWindows, type HostDetails } from '../api/fleet'

// The systems' own accounts, left out of Change password as in the fork, and of the list of accounts.
const SYSTEM_ACCOUNTS = new Set(['guest', 'defaultaccount', 'wdagutilityaccount', 'administrator', 'root'])
// Our server says "Administrators" on Windows and "admin" on a Mac. Before it asked for the administrators itself,
// Windows named the group in its own language: Administradores, Administrateurs, Amministratori.
export const isAdminGroup = (group?: string | null) => /^(admin$|(admin|ammin)istr)/i.test(group ?? '')

type Accounts = Pick<HostDetails, 'platform' | 'users'>
export const localAccounts = (host: Accounts) => (host.users ?? []).filter((u) => !SYSTEM_ACCOUNTS.has(u.username.toLowerCase()))
// A Mac always has an administrator (root is one): when none is known, it has not reported since our server asks for them.
export const adminsUnknown = (host: Accounts) => !isWindows(host.platform) && !(host.users ?? []).some((u) => isAdminGroup(u.groupname))
