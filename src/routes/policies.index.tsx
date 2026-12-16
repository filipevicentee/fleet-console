import { createFileRoute } from '@tanstack/react-router'
import PoliciesPage from '../pages/PoliciesPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/policies/')({ validateSearch: validateListSearch, component: PoliciesPage })
