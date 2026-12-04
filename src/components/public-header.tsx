import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Brand } from './brand'
import { useSession } from './session'

export function PublicHeader() {
  const { user, signOut } = useSession()
  return <header className="no-print border-b border-border bg-card"><div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-10"><Link to="/" aria-label="SchoolSync home"><Brand /></Link><nav className="flex flex-wrap items-center justify-end gap-2 sm:gap-5"><Button asChild variant="outline">{user ? <Link to="/school-demo">School demo</Link> : <Link to="/auth" search={{ demo: true }}>School demo</Link>}</Button>{user ? <><Button asChild variant="ghost"><Link to="/dashboard">My dashboard</Link></Button><Button variant="outline" onClick={signOut}>Sign out</Button></> : <><Button asChild variant="ghost" className="hidden sm:inline-flex"><Link to="/auth">Sign in</Link></Button><Button asChild><Link to="/register">Register your school<ArrowUpRight /></Link></Button></>}</nav></div></header>
}