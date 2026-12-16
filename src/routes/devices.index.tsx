import { createFileRoute } from '@tanstack/react-router'
import DevicesPage from '../pages/DevicesPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/devices/')({ validateSearch: validateListSearch, component: DevicesPage })
