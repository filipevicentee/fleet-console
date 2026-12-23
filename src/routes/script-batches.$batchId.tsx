import { createFileRoute } from '@tanstack/react-router'
import ScriptBatchPage from '../pages/ScriptBatchPage'

export const Route = createFileRoute('/script-batches/$batchId')({ component: ScriptBatchPage })
