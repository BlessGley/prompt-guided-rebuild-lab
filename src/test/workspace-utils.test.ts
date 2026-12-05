import { describe, expect, it } from 'vitest'
import { attendanceCsv, attendanceReportRows, canApproveSchools, canManageSchool, roleLabel } from '@/lib/workspace-utils'

describe('school and platform permissions', () => {
  it('allows administrators and principals to manage a school', () => {
    expect(canManageSchool(['school_admin'])).toBe(true)
    expect(canManageSchool(['principal'])).toBe(true)
    expect(canManageSchool(['teacher'])).toBe(false)
    expect(canManageSchool(['parent'])).toBe(false)
  })

  it('labels principals separately from administrators', () => {
    expect(roleLabel('principal')).toBe('Principal')
    expect(roleLabel('school_admin')).toBe('Administrator')
  })

  it('allows school approval only for the company platform owner', () => {
    expect(canApproveSchools(['super_admin'])).toBe(true)
    expect(canApproveSchools([])).toBe(false)
  })
})

describe('attendance reports', () => {
  it('exports real attendance with escaped student names and notes', () => {
    const rows = attendanceReportRows(
      [{ student_id: 's1', class_id: 'c1', date: '2026-12-05', status: 'late', note: 'Bus, delayed' }],
      [{ id: 's1', full_name: 'Ama "Ace" Mensah', admission_no: 'A001', class_id: 'c1' }],
      [{ id: 'c1', name: 'Year 4 A' }],
    )
    expect(attendanceCsv(rows)).toContain('"Ama ""Ace"" Mensah","A001","Year 4 A","2026-12-05","late","Bus, delayed"')
  })
})
