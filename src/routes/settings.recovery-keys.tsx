import { createFileRoute } from '@tanstack/react-router'
import RecoveryKeysPage from '../pages/settings/RecoveryKeysPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/settings/recovery-keys')({ validateSearch: validateListSearch, component: RecoveryKeysPage })
