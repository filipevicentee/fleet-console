import { createFileRoute } from '@tanstack/react-router'
import EditDevicePage from '../pages/edit/EditDevicePage'

export const Route = createFileRoute('/devices/$id/edit')({ component: EditDevicePage })
