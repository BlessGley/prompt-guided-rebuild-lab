import type { Enums, Tables } from '@/integrations/supabase/types'

export type AttendanceStatus = Enums<'attendance_status'>
export const attendanceStatuses: AttendanceStatus[] = ['present', 'absent', 'late', 'excused']
export function attendanceSummary(rows: Pick<Tables<'attendance'>, 'status'>[]) {
  const counts = { present: 0, absent: 0, late: 0, excused: 0 }
  for (const row of rows) counts[row.status]++
  const eligible = rows.length - counts.excused
  return { ...counts, total: rows.length, rate: eligible ? Math.round(((counts.present + counts.late) / eligible) * 1000) / 10 : 0 }
}
export function normalizeSchoolSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}