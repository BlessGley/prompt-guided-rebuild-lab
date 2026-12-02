import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { normalizeSchoolSlug } from './attendance'

export const getWorkspace = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase
    const accepted = await db.rpc('accept_invites')
    if (accepted.error) throw new Error(accepted.error.message)
    const results = await Promise.all([
      db.from('profiles').select('*').eq('id', context.userId).single(),
      db.from('user_roles').select('*').eq('user_id', context.userId),
      db.from('schools').select('*').order('created_at', { ascending: false }).limit(500),
      db.from('school_members').select('*').order('created_at').limit(500),
      db.from('classes').select('*').order('name').limit(500),
      db.from('students').select('*').order('full_name').limit(500),
      db.from('attendance').select('*').gte('date', new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)).order('date', { ascending: false }).limit(5000),
      db.from('announcements').select('*').order('created_at', { ascending: false }).limit(100),
      db.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
      db.from('school_invites').select('*').order('created_at', { ascending: false }).limit(500),
      db.from('parent_students').select('*').limit(500),
      db.from('profiles').select('id,full_name,email').order('full_name').limit(500),
      db.from('support_requests').select('*').order('created_at', { ascending: false }).limit(100),
      db.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
    ])
    for (const result of results) if (result.error) throw new Error(result.error.message)
    const [profile, roles, schools, members, classes, students, attendance, announcements, notifications, invites, links, people, support, audit] = results
    return {
      userId: context.userId, profile: profile?.data ?? null, roles: roles?.data ?? [],
      schools: schools?.data ?? [], members: members?.data ?? [], classes: classes?.data ?? [],
      students: students?.data ?? [], attendance: attendance?.data ?? [], announcements: announcements?.data ?? [],
      notifications: notifications?.data ?? [], invites: invites?.data ?? [], links: links?.data ?? [],
      people: people?.data ?? [], support: support?.data ?? [], audit: audit?.data ?? [],
    }
  })

export const registerSchool = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ name: z.string().min(2).max(120), email: z.email(), phone: z.string().max(40), address: z.string().max(300), school_type: z.string(), slug: z.string().min(3).max(50).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), academic_year: z.string().max(40), primary_color: z.string().regex(/^#[a-fA-F0-9]{6}$/), logo_url: z.string().nullable() }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.from('schools').insert({ ...data, slug: normalizeSchoolSlug(data.slug), created_by: context.userId, status: 'pending' }).select('id,slug').single()
    if (result.error) throw new Error(result.error.code === '23505' ? 'That school address is already taken. Please choose another.' : result.error.message)
    return result.data
  })

const schoolId = z.string().uuid()
const mutationSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('class'), school_id: schoolId, name: z.string().min(1).max(100), department: z.string().max(100), schedule: z.string().max(300), teacher_id: z.string().uuid().nullable() }),
  z.object({ action: z.literal('student'), school_id: schoolId, full_name: z.string().min(2).max(150), admission_no: z.string().max(40), class_id: z.string().uuid() }),
  z.object({ action: z.literal('invite'), school_id: schoolId, email: z.email(), role: z.enum(['teacher', 'parent', 'school_admin']) }),
  z.object({ action: z.literal('link'), school_id: schoolId, parent_id: z.string().uuid(), student_id: z.string().uuid() }),
  z.object({ action: z.literal('announcement'), school_id: schoolId, title: z.string().min(2).max(150), body: z.string().min(1).max(5000), event_date: z.string().nullable() }),
  z.object({ action: z.literal('school'), school_id: schoolId, name: z.string().min(2).max(120), phone: z.string().max(40), address: z.string().max(300), academic_year: z.string().max(40), primary_color: z.string().regex(/^#[a-fA-F0-9]{6}$/), logo_url: z.string().nullable() }),
  z.object({ action: z.literal('profile'), full_name: z.string().min(2).max(150), phone: z.string().max(40) }),
  z.object({ action: z.literal('notification'), id: z.string().uuid() }),
  z.object({ action: z.literal('support'), school_id: schoolId.nullable(), subject: z.string().min(2).max(150), message: z.string().min(1).max(5000) }),
  z.object({ action: z.literal('school_status'), school_id: schoolId, status: z.enum(['pending', 'active', 'suspended', 'rejected']), plan: z.string().min(1).max(40) }),
  z.object({ action: z.literal('resolve_support'), id: z.string().uuid() }),
])
export type WorkspaceMutation = z.infer<typeof mutationSchema>

export const mutateWorkspace = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(mutationSchema)
  .handler(async ({ data, context }) => {
    const db = context.supabase
    let error: { message: string } | null = null
    switch (data.action) {
      case 'class': {
        if (data.teacher_id) {
          const member = await db.from('school_members').select('id').eq('school_id', data.school_id).eq('user_id', data.teacher_id).eq('role', 'teacher').maybeSingle()
          if (!member.data) throw new Error('Choose a teacher from this school.')
        }
        const { action, ...values } = data
        ;({ error } = await db.from('classes').insert(values)); break
      }
      case 'student': {
        const cls = await db.from('classes').select('id').eq('id', data.class_id).eq('school_id', data.school_id).maybeSingle()
        if (!cls.data) throw new Error('Choose a class from this school.')
        const { action, ...values } = data
        ;({ error } = await db.from('students').insert(values)); break
      }
      case 'invite': {
        const { action, ...values } = data
        ;({ error } = await db.from('school_invites').insert({ ...values, email: values.email.toLowerCase().trim() })); break
      }
      case 'link': {
        const { action, ...values } = data
        ;({ error } = await db.from('parent_students').insert(values)); break
      }
      case 'announcement': {
        const { action, ...values } = data
        ;({ error } = await db.from('announcements').insert({ ...values, created_by: context.userId })); break
      }
      case 'school': {
        const { action, school_id, ...values } = data
        ;({ error } = await db.from('schools').update(values).eq('id', school_id)); break
      }
      case 'profile': ({ error } = await db.from('profiles').update({ full_name: data.full_name, phone: data.phone }).eq('id', context.userId)); break
      case 'notification': ({ error } = await db.from('notifications').update({ read: true }).eq('id', data.id).eq('user_id', context.userId)); break
      case 'support': ({ error } = await db.from('support_requests').insert({ school_id: data.school_id, subject: data.subject, message: data.message, user_id: context.userId })); break
      case 'school_status':
      case 'resolve_support': {
        const role = await db.rpc('has_role', { _user_id: context.userId, _role: 'super_admin' })
        if (role.error || !role.data) throw new Error('Only the platform owner can make this change.')
        if (data.action === 'school_status') ({ error } = await db.from('schools').update({ status: data.status, plan: data.plan }).eq('id', data.school_id))
        else ({ error } = await db.from('support_requests').update({ status: 'resolved' }).eq('id', data.id))
        break
      }
    }
    if (error) throw new Error(error.message)
    return { success: true }
  })

export const saveAttendance = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ school_id: schoolId, class_id: schoolId, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), rows: z.array(z.object({ student_id: schoolId, status: z.enum(['present', 'absent', 'late', 'excused']), note: z.string().max(500) })).min(1).max(500) }))
  .handler(async ({ data, context }) => {
    if (data.date > new Date().toISOString().slice(0, 10)) throw new Error('Attendance cannot be recorded for a future date.')
    const allowed = await context.supabase.rpc('can_mark_class', { _class: data.class_id })
    if (allowed.error || !allowed.data) throw new Error('You are not assigned to this class, or the school is not active.')
    const rows = data.rows.map(row => ({ ...row, school_id: data.school_id, class_id: data.class_id, date: data.date, marked_by: context.userId }))
    const result = await context.supabase.from('attendance').upsert(rows, { onConflict: 'student_id,date' })
    if (result.error) throw new Error(result.error.message)
    return { saved: rows.length }
  })

export const getPlatformStats = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const result = await context.supabase.rpc('platform_stats')
  if (result.error) throw new Error(result.error.message)
  return result.data
})

export const getPublicSchool = createServerFn({ method: 'GET' }).inputValidator(z.string().min(1).max(50)).handler(async ({ data }) => {
  const { createClient } = await import('@supabase/supabase-js')
  const key = process.env['SUPABASE_PUBLISHABLE_KEY']
  const url = process.env['SUPABASE_URL']
  if (!key || !url) throw new Error('School directory is unavailable.')
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers)
    if (headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization')
    headers.set('apikey', key)
    return fetch(input, { ...init, headers })
  } } })
  const result = await db.from('schools').select('name,slug,logo_url,primary_color,academic_year').eq('slug', data).eq('status', 'active').maybeSingle()
  if (result.error) throw new Error(result.error.message)
  return result.data as { name: string; slug: string; logo_url: string | null; primary_color: string; academic_year: string } | null
})