import { createFileRoute } from '@tanstack/react-router'
import ReportsPage from '../pages/reports/ReportsPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/reports/')({ validateSearch: validateListSearch, component: ReportsPage })
