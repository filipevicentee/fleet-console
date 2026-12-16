import { createFileRoute } from '@tanstack/react-router'
import NewPolicyPage from '../pages/NewPolicyPage'

export const Route = createFileRoute('/policies/new')({ component: NewPolicyPage })
