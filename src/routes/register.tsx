import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { ArrowRight, Check, School, Upload, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PublicHeader } from '@/components/public-header'
import { useSession } from '@/components/session'
import { registerSchool } from '@/lib/school.functions'
import { normalizeSchoolSlug } from '@/lib/attendance'
import { pageHead } from '@/lib/metadata'
import { supabase } from '@/integrations/supabase/client'

export const Route = createFileRoute('/register')({ head: () => pageHead('Register your school', 'Create your school’s own SchoolSync portal and bring your school community together.'), component: Register })
function Register() {
  const { user, loading } = useSession(); const [slug, setSlug] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [file, setFile] = useState<File | null>(null); const [done, setDone] = useState(false)
  const navigate = useNavigate()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!user) return
    setBusy(true); setError(''); const f = new FormData(event.currentTarget)
    try {
      let logo: string | null = null
      if (file) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a PNG, JPEG, or WebP logo smaller than 5 MB.')
        const path = `${user.id}/${crypto.randomUUID()}.${file.name.split('.').pop()}`
        const upload = await supabase.storage.from('school-logos').upload(path, file)
        if (upload.error) throw upload.error
        const signed = await supabase.storage.from('school-logos').createSignedUrl(path, 31536000)
        if (signed.error) throw signed.error
        logo = signed.data.signedUrl
      }
      await registerSchool({ data: { name: String(f.get('name')), email: String(f.get('email')), phone: String(f.get('phone')), address: String(f.get('address')), school_type: String(f.get('school_type')), slug, academic_year: String(f.get('academic_year')), primary_color: String(f.get('primary_color')), logo_url: logo } })
      setDone(true)
    } catch (e) { setError(e instanceof Error ? e.message : 'Registration failed. Please try again.') } finally { setBusy(false) }
  }
  return <><PublicHeader /><main className="mx-auto max-w-6xl px-5 py-12 sm:px-10 sm:py-16"><div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]"><div><span className="section-kicker">Welcome to your next school day</span><h1 className="mt-4 text-4xl font-semibold leading-tight">A new home for<br />your school community.</h1><p className="mt-5 max-w-sm text-sm leading-7 text-muted-foreground">Let’s get your school set up. Your own identity, your own space, and all your people together.</p><ol className="mt-10 grid gap-8">{[['01','Tell us about your school','A few details to make it yours.'],['02','We review your registration','Your platform administrator approves your school.'],['03','Bring your community in','Add classes and invite teachers and parents.']].map(([n,title,text]) => <li key={n} className="flex gap-4"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">{n}</span><div><h3 className="text-sm font-semibold">{title}</h3><p className="mt-1 text-xs text-muted-foreground">{text}</p></div></li>)}</ol></div><div>{done ? <div className="border-t border-border pt-8"><Check className="mb-5 size-12 text-success" /><h2 className="text-2xl font-semibold">You’re on the list.</h2><p className="my-5 text-sm leading-7 text-muted-foreground">Your school registration is awaiting approval. You can check its status in your dashboard.</p><Button onClick={() => navigate({ to: '/dashboard' })}>Go to my dashboard<ArrowRight /></Button></div> : !user ? <div className="border-t border-border pt-8"><School className="mb-5 size-12 text-primary" /><h2 className="text-2xl font-semibold">Start with your account</h2><p className="my-5 text-sm text-muted-foreground">{loading ? 'Checking your account…' : 'Sign in or create your administrator account before registering your school.'}</p><Button asChild><Link to="/auth">Continue to sign in<ArrowRight /></Link></Button></div> : <form onSubmit={submit} className="grid gap-5"><h2 className="mb-2 text-xl font-semibold">School details</h2><label className="field">School name<input name="name" required placeholder="e.g. Greenhill Academy" onChange={e => setSlug(normalizeSchoolSlug(e.target.value))} /></label><div className="grid gap-5 sm:grid-cols-2"><label className="field">School email<input name="email" type="email" required /></label><label className="field">Phone number<input name="phone" type="tel" required /></label></div><label className="field">Physical address<input name="address" required /></label><div className="grid gap-5 sm:grid-cols-2"><label className="field">School type<select name="school_type"><option>Primary school</option><option>Secondary school</option><option>Combined school</option><option>College</option></select></label><label className="field">Academic year<input name="academic_year" defaultValue="2026 / 2027" required /></label></div><label className="field">School portal address<span className="flex items-center rounded-md border border-input bg-card"><span className="px-3 text-sm text-muted-foreground">/s/</span><input className="!border-0" value={slug} onChange={e => setSlug(normalizeSchoolSlug(e.target.value))} minLength={3} maxLength={50} required /></span></label><div className="grid gap-5 sm:grid-cols-2"><label className="field">School logo<span className="flex min-h-14 items-center gap-3 rounded-md border border-dashed border-input bg-card p-3"><Upload className="size-4 text-muted-foreground" /><input className="!min-h-0 !border-0 !p-0 !text-xs" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setFile(e.target.files?.[0] || null)} /></span></label><label className="field">School colour<input type="color" name="primary_color" defaultValue="#6366f1" className="h-14" /></label></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button disabled={busy} className="mt-2 h-11">{busy && <LoaderCircle className="animate-spin" />}Submit school registration<ArrowRight /></Button></form>}</div></div></main></>
}