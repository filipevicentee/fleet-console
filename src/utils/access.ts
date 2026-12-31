import type { FileRoutesByTo } from '../routeTree.gen'
import { canEdit, isAdmin, type Me } from '../api/auth'
import { settingsSections } from '../pages/settingsSections'

// Who may open a page. Fleet itself decides what each role may do; these follow its rules, so that
// nobody is shown a page or a button that Fleet would refuse.
export type Access = 'everyone' | 'editors' | 'admins' // editors: admins and maintainers

export type PagePath = keyof FileRoutesByTo

const section = (id: string): Access => settingsSections.find((s) => s.id === id)?.access ?? 'admins'

// Every page is listed: one that is added without a line here does not compile.
const PAGES: Record<PagePath, Access> = {
  '/login': 'everyone',
  '/': 'everyone',
  '/alerts': 'everyone',
  '/alerts/$id': 'everyone',
  '/script-runs/$executionId': 'everyone',
  '/script-batches/$batchId': 'everyone',

  '/devices': 'everyone',
  '/devices/$id': 'everyone',
  '/devices/$id/edit': 'editors',
  '/devices/$id/assist': 'admins',

  '/groups': 'everyone',
  '/groups/$id': 'everyone',
  '/groups/new': 'editors',
  '/groups/$id/edit': 'editors',

  '/policies': 'everyone',
  '/policies/$id': 'everyone',
  '/policies/built-in': 'everyone',
  '/policies/new': 'editors',
  '/policies/$id/edit': 'editors',

  '/scripts': 'everyone',
  '/scripts/$id': 'everyone',
  '/scripts/new': 'editors',
  '/scripts/$id/edit': 'editors',

  '/reports': 'editors',
  '/reports/$id': 'editors',
  '/reports/new': 'editors',
  '/reports/$id/edit': 'editors',

  '/app-catalog': 'editors',
  '/app-catalog/$id': 'editors',
  '/app-catalog/new': 'editors',
  '/app-catalog/$id/edit': 'editors',

  '/software': 'everyone',
  '/software/titles/$id': 'everyone',
  '/software/os/$id': 'everyone',
  '/software/vulnerabilities/$cve': 'everyone',

  '/logs': 'editors',
  '/account': 'everyone',

  '/settings': 'editors', // shows only the sections the person may open
  '/settings/$section': 'admins', // decided per section, in pageAccess
  '/settings/enroll-secrets': section('enroll-secrets'),
  '/settings/enroll-secrets/new': section('enroll-secrets'),
  '/settings/enroll-secrets/$id/edit': section('enroll-secrets'),
  '/settings/users': section('users'),
  '/settings/users/$id': section('users'),
  '/settings/users/new': section('users'),
  '/settings/users/$id/edit': section('users'),
  '/settings/recovery-keys': section('recovery-keys'),
  '/settings/profiles': section('profiles'),
  '/settings/profiles/$id': section('profiles'),
  '/settings/profiles/new': section('profiles'),
  '/settings/profiles/$id/edit': section('profiles'),
}

export const allows = (access: Access, me?: Me) => access === 'everyone' || (access === 'editors' ? canEdit(me) : isAdmin(me))

export const canOpen = (path: PagePath, me?: Me) => allows(PAGES[path], me)

// fullPath: the address pattern of the route on screen. An address that is no page at all ends at the
// root route ("/"), whose "Page not found" is for everyone.
export function pageAccess(fullPath: string, params: Record<string, string | undefined>): Access {
  const path = (fullPath.replace(/\/$/, '') || '/') as PagePath
  return path === '/settings/$section' ? section(params.section ?? '') : PAGES[path]
}
