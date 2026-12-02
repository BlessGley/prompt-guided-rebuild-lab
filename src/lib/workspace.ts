import { queryOptions } from '@tanstack/react-query'
import { getWorkspace } from './school.functions'

export const workspaceOptions = queryOptions({ queryKey: ['workspace'], queryFn: () => getWorkspace(), staleTime: 15000 })
export type Workspace = Awaited<ReturnType<typeof getWorkspace>>