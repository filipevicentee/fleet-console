import { createFileRoute } from '@tanstack/react-router'
import EditEnrollSecretPage from '../pages/edit/EditEnrollSecretPage'

export const Route = createFileRoute('/settings/enroll-secrets/$id/edit')({ component: EditEnrollSecretPage })
