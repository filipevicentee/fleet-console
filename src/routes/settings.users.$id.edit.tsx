import { createFileRoute } from '@tanstack/react-router'
import EditUserPage from '../pages/edit/EditUserPage'

export const Route = createFileRoute('/settings/users/$id/edit')({ component: EditUserPage })
