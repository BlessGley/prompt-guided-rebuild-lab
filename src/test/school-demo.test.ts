import { describe, expect, it } from 'vitest'
import { createDemoStudents, markDemoAttendance, demoReport } from '@/lib/school-demo'

describe('school demo isolation', () => {
  it('changes sample attendance without changing the original records', () => {
    const original = createDemoStudents()
    const updated = markDemoAttendance(original, 'D001', 'absent')
    expect(updated.find(s => s.id === 'D001')?.status).toBe('absent')
    expect(original.find(s => s.id === 'D001')?.status).toBe('present')
  })
  it('starts a new demo with fresh sample records', () => {
    const modified = markDemoAttendance(createDemoStudents(), 'D001', 'absent')
    expect(modified.find(s => s.id === 'D001')?.status).toBe('absent')
    expect(createDemoStudents().find(s => s.id === 'D001')?.status).toBe('present')
  })
  it('exports the updated demo attendance', () => {
    expect(demoReport(markDemoAttendance(createDemoStudents(), 'D001', 'absent'))).toContain('D001,Amelia Mensah,Year 4 A,absent')
  })
})