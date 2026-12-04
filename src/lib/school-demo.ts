import { attendanceSummary, type AttendanceStatus } from './attendance'

export type DemoStudent = { id: string; name: string; className: string; status: AttendanceStatus }
export function createDemoStudents(): DemoStudent[] {
  return [
    { id: 'D001', name: 'Amelia Mensah', className: 'Year 4 A', status: 'present' },
    { id: 'D002', name: 'Daniel Owusu', className: 'Year 4 A', status: 'present' },
    { id: 'D003', name: 'Grace Adams', className: 'Year 4 A', status: 'absent' },
    { id: 'D004', name: 'Isaac Boateng', className: 'Year 4 A', status: 'late' },
    { id: 'D005', name: 'Maya Wilson', className: 'Year 5 A', status: 'present' },
    { id: 'D006', name: 'Noah Appiah', className: 'Year 5 A', status: 'excused' },
    { id: 'D007', name: 'Olivia Taylor', className: 'Year 5 A', status: 'present' },
    { id: 'D008', name: 'Samuel Asante', className: 'Year 5 A', status: 'present' },
  ]
}
export function markDemoAttendance(students: DemoStudent[], id: string, status: AttendanceStatus) {
  return students.map(student => student.id === id ? { ...student, status } : student)
}
export function demoReport(students: DemoStudent[]) {
  return ['Student ID,Name,Class,Status', ...students.map(s => [s.id, s.name, s.className, s.status].join(','))].join('\n')
}
export { attendanceSummary }