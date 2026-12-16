import { createFileRoute } from '@tanstack/react-router'
import PolicyPage from '../pages/PolicyPage'

export const Route = createFileRoute('/policies/$id/')({ component: PolicyPage })
