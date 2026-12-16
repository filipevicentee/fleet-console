import { createFileRoute } from '@tanstack/react-router'
import UsersPage from '../pages/settings/UsersPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/settings/users/')({ validateSearch: validateListSearch, component: UsersPage })
