import { createFileRoute } from '@tanstack/react-router'
import AlertsPage from '../pages/alerts/AlertsPage'
import { validateAlertsSearch } from '../pages/alerts/alertsSearch'

export const Route = createFileRoute('/alerts/')({ validateSearch: validateAlertsSearch, component: AlertsPage })
