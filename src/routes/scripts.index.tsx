import { createFileRoute } from '@tanstack/react-router'
import ScriptsPage from '../pages/ScriptsPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/scripts/')({ validateSearch: validateListSearch, component: ScriptsPage })
