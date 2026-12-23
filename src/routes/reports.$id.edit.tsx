import { createFileRoute } from '@tanstack/react-router'
import EditReportPage from '../pages/reports/EditReportPage'

export const Route = createFileRoute('/reports/$id/edit')({ component: EditReportPage })
