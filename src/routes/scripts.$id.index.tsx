import { createFileRoute } from '@tanstack/react-router'
import ScriptPage from '../pages/ScriptPage'

export const Route = createFileRoute('/scripts/$id/')({ component: ScriptPage })
