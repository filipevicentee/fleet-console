import { createFileRoute } from '@tanstack/react-router'
import NewEnrollSecretPage from '../pages/settings/NewEnrollSecretPage'

export const Route = createFileRoute('/settings/enroll-secrets/new')({ component: NewEnrollSecretPage })
