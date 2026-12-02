import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { useRouter, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'

const SessionContext = createContext<{ user: User | null; loading: boolean; signOut: () => Promise<void> }>({ user: null, loading: true, signOut: async () => {} })
export const useSession = () => useContext(SessionContext)
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter(); const queryClient = useQueryClient(); const navigate = useNavigate()
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null); setLoading(false)
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'USER_UPDATED') return
      void router.invalidate()
      if (event !== 'SIGNED_OUT') void queryClient.invalidateQueries()
    })
    void supabase.auth.getUser().then(({ data }) => { setUser(data.user); setLoading(false) })
    return () => subscription.unsubscribe()
  }, [router, queryClient])
  async function signOut() {
    await queryClient.cancelQueries(); queryClient.clear()
    await supabase.auth.signOut()
    await navigate({ to: '/auth', replace: true })
  }
  return <SessionContext.Provider value={{ user, loading, signOut }}>{children}</SessionContext.Provider>
}