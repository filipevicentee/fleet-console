import { createFileRoute } from '@tanstack/react-router'
import NewReportPage from '../pages/reports/NewReportPage'

export const Route = createFileRoute('/reports/new')({ component: NewReportPage })
