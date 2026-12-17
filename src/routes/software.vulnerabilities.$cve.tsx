import { createFileRoute } from '@tanstack/react-router'
import VulnerabilityPage from '../pages/software/VulnerabilityPage'

export const Route = createFileRoute('/software/vulnerabilities/$cve')({ component: VulnerabilityPage })
