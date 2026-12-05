import type { AttendanceReportRow } from './workspace-utils'
import { attendanceCsv } from './workspace-utils'

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportAttendanceCsv(rows: AttendanceReportRow[], school: string) {
  saveBlob(new Blob([attendanceCsv(rows)], { type: 'text/csv;charset=utf-8' }), `${school}-attendance.csv`)
}

export async function exportAttendanceExcel(rows: AttendanceReportRow[], school: string) {
    const { default: ExcelJS } = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Attendance')
    sheet.columns = [
      { header: 'Student', key: 'student', width: 28 },
      { header: 'Admission number', key: 'admission', width: 20 },
      { header: 'Class', key: 'className', width: 20 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Status', key: 'status', width: 14 },
      { header: 'Note', key: 'note', width: 40 },
    ]
    rows.forEach(row => sheet.addRow(row))
    sheet.getRow(1).font = { bold: true }
    const buffer = await workbook.xlsx.writeBuffer()
    saveBlob(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${school}-attendance.xlsx`)
}

export async function exportAttendancePdf(rows: AttendanceReportRow[], school: string) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const document = new jsPDF({ orientation: 'landscape' })
  document.setFontSize(16)
  document.text(`${school} — Attendance report`, 14, 15)
  document.setFontSize(9)
  document.text(`Generated ${new Date().toLocaleDateString()}`, 14, 22)
  autoTable(document, {
    startY: 28,
    head: [['Student', 'Admission', 'Class', 'Date', 'Status', 'Note']],
    body: rows.map(row => [row.student, row.admission, row.className, row.date, row.status, row.note]),
    styles: { fontSize: 8 },
  })
  document.save(`${school}-attendance.pdf`)
}
