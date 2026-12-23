import { createFileRoute } from '@tanstack/react-router'
import LogsPage from '../pages/logs/LogsPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/logs')({ validateSearch: validateListSearch, component: LogsPage })
