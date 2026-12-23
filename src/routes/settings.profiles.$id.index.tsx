import { createFileRoute } from '@tanstack/react-router'
import ProfilePage from '../pages/settings/ProfilePage'

export const Route = createFileRoute('/settings/profiles/$id/')({ component: ProfilePage })
