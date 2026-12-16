import { createFileRoute } from '@tanstack/react-router'
import UserPage from '../pages/settings/UserPage'

export const Route = createFileRoute('/settings/users/$id/')({ component: UserPage })
