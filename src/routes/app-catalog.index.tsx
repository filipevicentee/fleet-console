import { createFileRoute } from '@tanstack/react-router'
import AppCatalogPage from '../pages/AppCatalogPage'
import { validateListSearch } from '../utils/listSearch'

export const Route = createFileRoute('/app-catalog/')({ validateSearch: validateListSearch, component: AppCatalogPage })
