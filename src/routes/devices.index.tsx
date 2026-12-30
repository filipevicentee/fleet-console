import { createFileRoute } from '@tanstack/react-router'
import DevicesPage from '../pages/DevicesPage'
import { validateDevicesSearch } from '../pages/devicesSearch'

export const Route = createFileRoute('/devices/')({ validateSearch: validateDevicesSearch, component: DevicesPage })
