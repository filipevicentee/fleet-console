import { createFileRoute } from '@tanstack/react-router'
import ProfilesPage from '../pages/settings/ProfilesPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/settings/profiles/')({ validateSearch: validateListSearch, component: ProfilesPage })
