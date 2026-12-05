import { useEffect, useMemo, useState } from 'react'
import { Check, ClipboardCheck, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Workspace } from '@/lib/workspace'
import type { Tables } from '@/integrations/supabase/types'
import { attendanceStatuses, attendanceSummary, type AttendanceStatus } from '@/lib/attendance'
import { saveAttendance } from '@/lib/school.functions'
import { EmptyState, PanelHeading, formatDate } from './workspace-shared'

type Draft = { status: AttendanceStatus; note: string }

export function AttendancePanel({ data, school, canManage, onSaved }: { data: Workspace; school: Tables<'schools'>; canManage: boolean; onSaved: () => Promise<void> }) {
  const isParent = data.members.some(member => member.school_id === school.id && member.user_id === data.userId && member.role === 'parent')
  const availableClasses = data.classes.filter(item => item.school_id === school.id && (canManage || item.teacher_id === data.userId))
  const [classId, setClassId] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!availableClasses.some(item => item.id === classId)) setClassId(availableClasses[0]?.id || '')
  }, [availableClasses, classId])

  const classStudents = useMemo(() => data.students.filter(item => item.school_id === school.id && item.class_id === classId), [data.students, school.id, classId])
  useEffect(() => {
    const next: Record<string, Draft> = {}
    for (const student of classStudents) {
      const record = data.attendance.find(item => item.student_id === student.id && item.date === date && item.class_id === classId)
      next[student.id] = { status: record?.status || 'present', note: record?.note || '' }
    }
    setDrafts(next)
    setMessage('')
    setError('')
  }, [classStudents, data.attendance, classId, date])

  async function save() {
    if (!classId || !classStudents.length) return
    setBusy(true); setError(''); setMessage('')
    try {
      await saveAttendance({ data: { school_id: school.id, class_id: classId, date, rows: classStudents.map(student => ({ student_id: student.id, status: drafts[student.id]?.status || 'present', note: drafts[student.id]?.note || '' })) } })
      await onSaved()
      setMessage(`Attendance saved for ${classStudents.length} students.`)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Attendance could not be saved.') } finally { setBusy(false) }
  }

  if (isParent && !canManage) return <ParentAttendance data={data} school={school} />
  if (!availableClasses.length) return <EmptyState icon={ClipboardCheck} title="No assigned classes">A school administrator or principal needs to assign you to a class before you can mark attendance.</EmptyState>

  const selectedClass = availableClasses.find(item => item.id === classId)
  const summary = attendanceSummary(classStudents.map(student => ({ status: drafts[student.id]?.status || 'present' })))
  return <section>
    <PanelHeading eyebrow="Daily register" title="Attendance" description="Record each student once per day. Parents are notified automatically when their child is absent or late." action={<Button disabled={busy || !classStudents.length} onClick={save}><Check />{busy ? 'Saving…' : 'Save attendance'}</Button>} />
    <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="field">Class<select value={classId} onChange={event => setClassId(event.target.value)}>{availableClasses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="field">Date<input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={event => setDate(event.target.value)} /></label>
      <div className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">Attendance rate</p><p className="mt-1 text-xl font-semibold">{summary.rate}%</p></div>
      <div className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">Students</p><p className="mt-1 text-xl font-semibold">{classStudents.length}</p></div>
    </div>
    {selectedClass && <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{selectedClass.schedule || 'No schedule added'} · {selectedClass.department || 'General'}</p><Button variant="outline" size="sm" onClick={() => setDrafts(current => Object.fromEntries(classStudents.map(student => [student.id, { status: 'present', note: current[student.id]?.note || '' }])))}>Mark everyone present</Button></div>}
    {classStudents.length ? <div className="mt-5 overflow-x-auto rounded-lg border bg-card"><table className="data-table"><thead><tr><th>Student</th><th>Status</th><th>Note for parents</th></tr></thead><tbody>{classStudents.map(student => <tr key={student.id}><td className="min-w-44"><strong>{student.full_name}</strong><p className="mt-1 text-xs text-muted-foreground">{student.admission_no || 'No admission number'}</p></td><td><select className="control min-w-32" aria-label={`Attendance for ${student.full_name}`} value={drafts[student.id]?.status || 'present'} onChange={event => setDrafts(current => ({ ...current, [student.id]: { status: event.target.value as AttendanceStatus, note: current[student.id]?.note || '' } }))}>{attendanceStatuses.map(status => <option key={status} value={status}>{status}</option>)}</select></td><td><input className="control min-w-52" aria-label={`Note for ${student.full_name}`} placeholder="Optional note" value={drafts[student.id]?.note || ''} onChange={event => setDrafts(current => ({ ...current, [student.id]: { status: current[student.id]?.status || 'present', note: event.target.value } }))} /></td></tr>)}</tbody></table></div> : <div className="mt-6"><EmptyState icon={Users} title="No students in this class">Add students from the Students page, then return to complete the register.</EmptyState></div>}
    {error && <p role="alert" className="mt-4 rounded-md bg-danger-soft p-3 text-sm text-destructive">{error}</p>}
    {message && <p role="status" className="mt-4 rounded-md bg-success-soft p-3 text-sm text-success">{message}</p>}
  </section>
}

function ParentAttendance({ data, school }: { data: Workspace; school: Tables<'schools'> }) {
  const childIds = data.links.filter(link => link.school_id === school.id && link.parent_id === data.userId).map(link => link.student_id)
  const children = data.students.filter(student => childIds.includes(student.id))
  const rows = data.attendance.filter(row => childIds.includes(row.student_id))
  if (!children.length) return <EmptyState icon={Users} title="No linked children yet">Ask your school administrator or principal to link your account to your child’s student record.</EmptyState>
  return <section><PanelHeading eyebrow="Your family" title="Children’s attendance" description="A private view of attendance for the children linked to your account." />
    <div className="mt-7 grid gap-4 sm:grid-cols-2">{children.map(child => { const summary = attendanceSummary(rows.filter(row => row.student_id === child.id)); return <article key={child.id} className="rounded-lg border bg-card p-5"><h3 className="font-semibold">{child.full_name}</h3><p className="mt-1 text-xs text-muted-foreground">{data.classes.find(item => item.id === child.class_id)?.name || 'Class not assigned'}</p><div className="mt-5 flex items-end justify-between"><span className="text-3xl font-semibold">{summary.rate}%</span><span className="text-xs text-muted-foreground">{summary.total} recorded days</span></div><div className="mt-4 flex gap-3 text-xs text-muted-foreground"><span>{summary.absent} absent</span><span>{summary.late} late</span><span>{summary.excused} excused</span></div></article>})}</div>
    <h3 className="mb-4 mt-9 font-semibold">Attendance history</h3><div className="overflow-x-auto rounded-lg border bg-card"><table className="data-table"><thead><tr><th>Date</th><th>Child</th><th>Status</th><th>Note</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td className="whitespace-nowrap">{formatDate(row.date)}</td><td>{children.find(child => child.id === row.student_id)?.full_name}</td><td><span className={`status-chip status-${row.status}`}>{row.status}</span></td><td>{row.note || '—'}</td></tr>)}</tbody></table>{!rows.length && <p className="p-8 text-center text-sm text-muted-foreground">No attendance has been recorded yet.</p>}</div>
  </section>
}
