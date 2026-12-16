import { createFileRoute } from '@tanstack/react-router'
import EditPolicyPage from '../pages/edit/EditPolicyPage'

export const Route = createFileRoute('/policies/$id/edit')({ component: EditPolicyPage })
