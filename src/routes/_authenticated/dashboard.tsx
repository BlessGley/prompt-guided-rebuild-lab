import { createFileRoute } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { workspaceOptions } from '@/lib/workspace'
import { pageHead } from '@/lib/metadata'
import { WorkspaceApp } from '@/components/workspace-app'

export const Route = createFileRoute('/_authenticated/dashboard')({ loader: ({ context }) => context.queryClient.ensureQueryData(workspaceOptions), head: () => pageHead('Your school day', 'Your school attendance, classes, people, announcements, and reports in one place.'), component: Dashboard })
function Dashboard() { const { data } = useSuspenseQuery(workspaceOptions); return <WorkspaceApp data={data} /> }