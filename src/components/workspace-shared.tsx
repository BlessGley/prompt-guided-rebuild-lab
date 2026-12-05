import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { WorkspaceMutation } from '@/lib/school.functions'
import type { Workspace } from '@/lib/workspace'

export type Mutate = (input: WorkspaceMutation) => Promise<void>

export function PanelHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-4"><div>{eyebrow && <p className="section-kicker">{eyebrow}</p>}<h2 className="mt-2 text-2xl font-semibold">{title}</h2>{description && <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>}</div>{action}</div>
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center"><Icon className="mx-auto size-9 text-primary" /><h3 className="mt-4 font-semibold">{title}</h3><div className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{children}</div></div>
}

export function formatDate(value: string | null) {
  if (!value) return 'No event date'
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value.includes('T') ? value : `${value}T12:00:00`))
}

export function personName(data: Workspace, id: string) {
  const person = data.people.find(item => item.id === id)
  return person?.full_name || person?.email || 'Unknown member'
}
