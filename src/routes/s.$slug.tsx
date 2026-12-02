import { createFileRoute, Link } from '@tanstack/react-router'
import { GraduationCap, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PublicHeader } from '@/components/public-header'
import { getPublicSchool } from '@/lib/school.functions'
import { pageHead } from '@/lib/metadata'

export const Route = createFileRoute('/s/$slug')({ loader: ({ params }) => getPublicSchool({ data: params.slug }), head: ({ loaderData }) => pageHead(loaderData?.name || 'School portal', `Welcome to ${loaderData?.name || 'your school'} on SchoolSync.`), component: SchoolPortal })
function SchoolPortal() {
  const school = Route.useLoaderData()
  return <><PublicHeader /><main className="mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center">{school ? <>{school.logo_url ? <img src={school.logo_url} alt={`${school.name} logo`} className="mb-6 size-20 object-contain" /> : <GraduationCap className="mb-6 size-16 text-primary" />}<p className="section-kicker">Your school community</p><h1 className="mt-4 text-4xl font-semibold">{school.name}</h1><p className="mt-4 text-muted-foreground">Academic year {school.academic_year}</p><div className="mt-10 flex flex-wrap justify-center gap-3"><Button asChild><Link to="/auth">Sign in to your portal<ArrowRight /></Link></Button><Button variant="outline" asChild><Link to="/dashboard">Open my dashboard</Link></Button></div></> : <><h1 className="text-3xl font-semibold">School portal unavailable</h1><p className="my-5 text-sm text-muted-foreground">This school may be awaiting approval, inactive, or using a different address.</p><Button asChild><Link to="/auth">Sign in to check your school</Link></Button></>}</main></>
}