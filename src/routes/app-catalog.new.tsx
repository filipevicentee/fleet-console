import { createFileRoute } from '@tanstack/react-router'
import NewAppPage from '../pages/NewAppPage'

export const Route = createFileRoute('/app-catalog/new')({ component: NewAppPage })
