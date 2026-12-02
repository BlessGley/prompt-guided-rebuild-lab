import { GraduationCap } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Brand({ compact = false, className }: { compact?: boolean; className?: string }) {
  return <span className={cn('inline-flex items-center gap-2.5 font-bold', className)}><span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><GraduationCap className="size-5" /></span>{!compact && <span className="text-xl">School<span className="font-normal">Sync</span><span className="text-primary">.</span></span>}</span>
}