import { createFileRoute } from '@tanstack/react-router'
import ScriptRunPage from '../pages/ScriptRunPage'

// name: the script's name as the page that links here knows it (Fleet's result does not carry it).
export const Route = createFileRoute('/script-runs/$executionId')({
  validateSearch: (s: Record<string, unknown>): { name?: string } => ({ name: typeof s.name === 'string' && s.name ? s.name : undefined }),
  component: ScriptRunPage,
})
