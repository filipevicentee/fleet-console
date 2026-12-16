import { createFileRoute } from '@tanstack/react-router'
import EditScriptPage from '../pages/edit/EditScriptPage'

export const Route = createFileRoute('/scripts/$id/edit')({ component: EditScriptPage })
