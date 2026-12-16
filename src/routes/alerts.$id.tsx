import { createFileRoute } from '@tanstack/react-router'
import NotificationPage from '../pages/alerts/NotificationPage'
import { isNotificationType, type NotificationType } from '../pages/alerts/notificationTypes'

// The kind travels in the address so that an older entry is still found (the server lists the newest 500 of a kind).
export const Route = createFileRoute('/alerts/$id')({
  validateSearch: (s: Record<string, unknown>): { type?: NotificationType } => ({ type: isNotificationType(s.type) ? s.type : undefined }),
  component: NotificationPage,
})
