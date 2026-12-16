import { createFileRoute } from '@tanstack/react-router'
import SettingsSectionPage from '../pages/SettingsSectionPage'

export const Route = createFileRoute('/settings/$section')({ component: SettingsSectionPage })
