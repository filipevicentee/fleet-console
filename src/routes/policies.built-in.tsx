import { createFileRoute } from '@tanstack/react-router'
import BuiltinPoliciesPage from '../pages/BuiltinPoliciesPage'

export const Route = createFileRoute('/policies/built-in')({ component: BuiltinPoliciesPage })
