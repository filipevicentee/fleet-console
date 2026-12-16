import { createFileRoute } from '@tanstack/react-router'
import EditAppPage from '../pages/edit/EditAppPage'

export const Route = createFileRoute('/app-catalog/$id/edit')({ component: EditAppPage })
