import { createFileRoute } from '@tanstack/react-router'
import AppPage from '../pages/AppPage'

export const Route = createFileRoute('/app-catalog/$id/')({ component: AppPage })
