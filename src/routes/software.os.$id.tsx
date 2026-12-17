import { createFileRoute } from '@tanstack/react-router'
import OsVersionPage from '../pages/software/OsVersionPage'

export const Route = createFileRoute('/software/os/$id')({ component: OsVersionPage })
