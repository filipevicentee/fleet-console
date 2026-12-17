import { createFileRoute } from '@tanstack/react-router'
import DevicePage from '../pages/device/DevicePage'

// The tab is kept in the address, so Back and a shared link land on it. "details" is left out.
export const Route = createFileRoute('/devices/$id/')({
  validateSearch: (s: Record<string, unknown>): { tab?: 'software' } => ({ tab: s.tab === 'software' ? 'software' : undefined }),
  component: DevicePage,
})
