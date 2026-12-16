import { createFileRoute } from '@tanstack/react-router'
import GroupsPage from '../pages/GroupsPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/groups/')({ validateSearch: validateListSearch, component: GroupsPage })
