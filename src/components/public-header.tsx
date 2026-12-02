import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Brand } from './brand'
import { useSession } from './session'

export function PublicHeader() {
  const { user, signOut } = useSession()
  return <header className="no-print border-b border-border bg-card"><div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-10"><Link to="/" aria-label="SchoolSync home"><Brand /></Link><nav className="flex items-center gap-3 sm:gap-7">{user ? <><Button asChild variant="ghost"><Link to="/dashboard">My dashboard</Link></Button><Button variant="outline" onClick={signOut}>Sign out</Button></> : <><Button asChild variant="ghost" className="hidden sm:inline-flex"><Link to="/auth">Sign in</Link></Button><Button asChild><Link to="/register">Register your school<ArrowUpRight /></Link></Button></>}</nav></div></header>
}