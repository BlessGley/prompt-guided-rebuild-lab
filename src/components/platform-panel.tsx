import { useState } from 'react'
import { Building2, CheckCircle2, LifeBuoy, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Workspace } from '@/lib/workspace'
import { EmptyState, PanelHeading, formatDate, type Mutate } from './workspace-shared'

type Stats = { schools: number; active: number; pending: number; students: number; teachers: number; principals: number; parents: number; attendance_today: number; present_rate: number }

export function PlatformPanel({ data, mutate }: { data: Workspace; mutate: Mutate }) {
  const stats = (data.platformStats || {}) as Stats
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  async function update(key: string, action: Parameters<Mutate>[0]) {
    setBusy(key); setError('')
    try { await mutate(action) } catch (reason) { setError(reason instanceof Error ? reason.message : 'The change could not be saved.') } finally { setBusy('') }
  }
  return <section>
    <PanelHeading eyebrow="Company administration" title="Platform overview" description="Review school registrations, manage access and subscriptions, and resolve support requests. Only the company platform owner can make these changes." />
    <div className="mt-7 grid grid-cols-2 gap-4 xl:grid-cols-4">{[
      ['Registered schools', stats.schools || 0, Building2], ['Active schools', stats.active || 0, CheckCircle2], ['Students', stats.students || 0, ShieldCheck], ['30-day attendance', `${stats.present_rate || 0}%`, CheckCircle2],
    ].map(([label, value, Icon]) => { const I = Icon as typeof Building2; return <article key={String(label)} className="rounded-lg border bg-card p-5"><I className="size-5 text-primary" /><p className="mt-4 text-2xl font-semibold">{String(value)}</p><p className="mt-1 text-xs text-muted-foreground">{String(label)}</p></article> })}</div>
    <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">{[['Awaiting approval', stats.pending || 0], ['Teachers', stats.teachers || 0], ['Principals', stats.principals || 0], ['Parents', stats.parents || 0]].map(([label, value]) => <div key={label} className="border-b border-border py-3"><strong>{value}</strong><p className="mt-1 text-xs text-muted-foreground">{label}</p></div>)}</div>
    {error && <p role="alert" className="mt-5 rounded-md bg-danger-soft p-3 text-sm text-destructive">{error}</p>}
    <div className="mt-9 flex items-center justify-between gap-4"><h3 className="text-lg font-semibold">School accounts</h3><span className="text-xs text-muted-foreground">{stats.attendance_today || 0} attendance records today</span></div>
    {data.schools.length ? <div className="mt-4 overflow-x-auto rounded-lg border bg-card"><table className="data-table"><thead><tr><th>School</th><th>Registered</th><th>Plan</th><th>Status</th></tr></thead><tbody>{data.schools.map(school => <tr key={school.id}><td className="min-w-52"><strong>{school.name}</strong><p className="mt-1 text-xs text-muted-foreground">{school.email} · /s/{school.slug}</p></td><td className="whitespace-nowrap">{formatDate(school.created_at)}</td><td><select className="control min-w-28" aria-label={`Subscription plan for ${school.name}`} disabled={busy === school.id} value={school.plan} onChange={event => update(school.id, { action: 'school_status', school_id: school.id, status: school.status, plan: event.target.value })}><option value="starter">Starter</option><option value="standard">Standard</option><option value="premium">Premium</option></select></td><td><select className={`control min-w-32 status-${school.status}`} aria-label={`Approval status for ${school.name}`} disabled={busy === school.id} value={school.status} onChange={event => update(school.id, { action: 'school_status', school_id: school.id, status: event.target.value as typeof school.status, plan: school.plan })}><option value="pending">Pending</option><option value="active">Approved / active</option><option value="suspended">Suspended</option><option value="rejected">Rejected</option></select></td></tr>)}</tbody></table></div> : <div className="mt-5"><EmptyState icon={Building2} title="No school registrations">New school registrations will appear here for company review.</EmptyState></div>}
    <h3 className="mb-4 mt-10 text-lg font-semibold">Support requests</h3>
    {data.support.length ? <div className="grid gap-4">{data.support.map(request => <article key={request.id} className="rounded-lg border bg-card p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="font-semibold">{request.subject}</h4><p className="mt-1 text-xs text-muted-foreground">{data.schools.find(school => school.id === request.school_id)?.name || 'Platform user'} · {formatDate(request.created_at)}</p></div><span className={`status-chip ${request.status === 'resolved' ? 'status-active' : 'status-pending'}`}>{request.status}</span></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{request.message}</p>{request.status !== 'resolved' && <Button className="mt-4" size="sm" variant="outline" disabled={busy === request.id} onClick={() => update(request.id, { action: 'resolve_support', id: request.id })}><LifeBuoy />Mark resolved</Button>}</article>)}</div> : <EmptyState icon={LifeBuoy} title="No support requests">School and parent support requests will appear here.</EmptyState>}
    <h3 className="mb-4 mt-10 text-lg font-semibold">Recent platform activity</h3><div className="divide-y divide-border rounded-lg border bg-card px-5">{data.audit.slice(0, 20).map(log => <div key={log.id} className="flex flex-wrap justify-between gap-2 py-4 text-sm"><span>{data.schools.find(school => school.id === log.school_id)?.name || 'Platform'} · {log.action}</span><time className="text-xs text-muted-foreground">{formatDate(log.created_at)}</time></div>)}{!data.audit.length && <p className="py-8 text-center text-sm text-muted-foreground">No platform activity yet.</p>}</div>
  </section>
}
