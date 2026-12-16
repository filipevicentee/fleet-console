import { createFileRoute } from '@tanstack/react-router'
import NewScriptPage from '../pages/NewScriptPage'

export const Route = createFileRoute('/scripts/new')({ component: NewScriptPage })
