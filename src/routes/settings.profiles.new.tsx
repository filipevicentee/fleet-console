import { createFileRoute } from '@tanstack/react-router'
import NewProfilePage from '../pages/settings/NewProfilePage'

export const Route = createFileRoute('/settings/profiles/new')({ component: NewProfilePage })
