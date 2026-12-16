import { createFileRoute } from '@tanstack/react-router'
import DevicePage from '../pages/device/DevicePage'

export const Route = createFileRoute('/devices/$id/')({ component: DevicePage })
