import { createFileRoute } from '@tanstack/react-router'
import EditGroupPage from '../pages/edit/EditGroupPage'

export const Route = createFileRoute('/groups/$id/edit')({ component: EditGroupPage })
