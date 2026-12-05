import type { Enums, Tables } from '@/integrations/supabase/types'

export function canManageSchool(roles: Enums<'school_role'>[]) {
  return roles.includes('school_admin') || roles.includes('principal')
}

export function canApproveSchools(roles: Enums<'app_role'>[]) {
  return roles.includes('super_admin')
}

export function roleLabel(role: Enums<'school_role'>) {
  return ({ school_admin: 'Administrator', principal: 'Principal', teacher: 'Teacher', parent: 'Parent' })[role]
}

export type AttendanceReportRow = {
  student: string
  admission: string
  className: string
  date: string
  status: Enums<'attendance_status'>
  note: string
}

export function attendanceReportRows(
  attendance: Pick<Tables<'attendance'>, 'student_id' | 'class_id' | 'date' | 'status' | 'note'>[],
  students: Pick<Tables<'students'>, 'id' | 'full_name' | 'admission_no' | 'class_id'>[],
  classes: Pick<Tables<'classes'>, 'id' | 'name'>[],
): AttendanceReportRow[] {
  return attendance.map(row => {
    const student = students.find(item => item.id === row.student_id)
    return {
      student: student?.full_name || 'Former student',
      admission: student?.admission_no || '',
      className: classes.find(item => item.id === row.class_id)?.name || 'Unassigned',
      date: row.date,
      status: row.status,
      note: row.note,
    }
  })
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`
}

export function attendanceCsv(rows: AttendanceReportRow[]) {
  return [
    ['Student', 'Admission number', 'Class', 'Date', 'Status', 'Note'].join(','),
    ...rows.map(row => [row.student, row.admission, row.className, row.date, row.status, row.note].map(csvCell).join(',')),
  ].join('\n')
}
