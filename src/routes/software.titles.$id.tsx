import { createFileRoute } from '@tanstack/react-router'
import SoftwareTitlePage from '../pages/software/SoftwareTitlePage'

export const Route = createFileRoute('/software/titles/$id')({ component: SoftwareTitlePage })
