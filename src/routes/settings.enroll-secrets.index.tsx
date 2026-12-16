import { createFileRoute } from '@tanstack/react-router'
import EnrollSecretsPage from '../pages/settings/EnrollSecretsPage'

export const Route = createFileRoute('/settings/enroll-secrets/')({ component: EnrollSecretsPage })
