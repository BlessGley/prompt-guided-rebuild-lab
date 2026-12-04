import { createFileRoute } from '@tanstack/react-router'
import { SchoolDemo } from '@/components/school-demo'
import { pageHead } from '@/lib/metadata'

export const Route = createFileRoute('/_authenticated/school-demo')({
  head: () => pageHead('School demo', 'Explore school attendance, classes, and reports with sample records in your SchoolSync account.'),
  component: SchoolDemo,
})