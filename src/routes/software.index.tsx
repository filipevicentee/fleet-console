import { createFileRoute } from '@tanstack/react-router'
import SoftwarePage from '../pages/software/SoftwarePage'
import { validateSoftwareSearch } from '../pages/software/softwareSearch'

export const Route = createFileRoute('/software/')({ validateSearch: validateSoftwareSearch, component: SoftwarePage })
