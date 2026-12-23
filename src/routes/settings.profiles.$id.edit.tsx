import { createFileRoute } from '@tanstack/react-router'
import EditProfilePage from '../pages/settings/EditProfilePage'

export const Route = createFileRoute('/settings/profiles/$id/edit')({ component: EditProfilePage })
