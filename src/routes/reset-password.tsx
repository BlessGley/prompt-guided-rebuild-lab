import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { Brand } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { pageHead } from '@/lib/metadata'

export const Route = createFileRoute('/reset-password')({ head: () => pageHead('Reset your password', 'Securely set a new password for your SchoolSync account.'), component: ResetPassword })
function ResetPassword() {
  const [recovery, setRecovery] = useState(false); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false)
  const navigate = useNavigate()
  useEffect(() => { setRecovery(window.location.hash.includes('type=recovery')) }, [])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true)
    const form = new FormData(event.currentTarget)
    if (form.get('password') !== form.get('confirm')) { setError('Passwords must match.'); setBusy(false); return }
    const result = await supabase.auth.updateUser({ password: String(form.get('password')) })
    if (result.error) setError(result.error.message); else setDone(true)
    setBusy(false)
  }
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16"><Link to="/" className="mb-10"><Brand /></Link><h1 className="mb-3 text-3xl font-semibold">A fresh start</h1>{done ? <><p className="mb-6 text-success">Your password has been updated.</p><Button onClick={() => navigate({ to: '/dashboard' })}>Open my dashboard</Button></> : recovery ? <form onSubmit={submit} className="mt-5 grid gap-5"><label className="field">New password<input type="password" name="password" minLength={8} autoComplete="new-password" required /></label><label className="field">Confirm new password<input type="password" name="confirm" minLength={8} autoComplete="new-password" required /></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button disabled={busy}>Update password</Button></form> : <><p className="mb-6 text-muted-foreground">Open the password reset link from your email to continue.</p><Button asChild><Link to="/auth">Back to sign in</Link></Button></>}</main>
}