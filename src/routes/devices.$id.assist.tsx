import { createFileRoute } from '@tanstack/react-router'
import AssistPage from '../pages/assist/AssistPage'

export const Route = createFileRoute('/devices/$id/assist')({ component: AssistPage })
