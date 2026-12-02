import { useState, type FormEvent } from 'react'
import { X, LoaderCircle } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

export type FormField = { name: string; label: string; type?: string; value?: string; required?: boolean; options?: { value: string; label: string }[] }
export function ActionDialog({ title, description, fields, onSubmit, onClose, submitLabel = 'Save' }: { title: string; description?: string; fields: FormField[]; onSubmit: (values: Record<string, string>) => Promise<void>; onClose: () => void; submitLabel?: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')
    const values = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>
    try { await onSubmit(values); onClose() } catch (e) { setError(e instanceof Error ? e.message : 'Could not save. Please try again.') } finally { setBusy(false) }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose() }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description || 'SchoolSync'}</DialogDescription></DialogHeader><form onSubmit={submit} className="grid gap-4">{fields.map(field => <label className="field" key={field.name}>{field.label}{field.options ? <select name={field.name} defaultValue={field.value || ''} required={field.required}><option value="">Select…</option>{field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : field.type === 'textarea' ? <textarea name={field.name} defaultValue={field.value} required={field.required} /> : <input name={field.name} type={field.type || 'text'} defaultValue={field.value} required={field.required} />}</label>)}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy && <LoaderCircle className="animate-spin" />}{submitLabel}</Button></div></form></DialogContent></Dialog>
}