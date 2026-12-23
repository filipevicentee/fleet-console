import { createFileRoute } from '@tanstack/react-router'
import ReportPage from '../pages/reports/ReportPage'

export const Route = createFileRoute('/reports/$id/')({ component: ReportPage })
