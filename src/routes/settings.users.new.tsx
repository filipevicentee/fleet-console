import { createFileRoute } from '@tanstack/react-router'
import NewUserPage from '../pages/settings/NewUserPage'

export const Route = createFileRoute('/settings/users/new')({ component: NewUserPage })
