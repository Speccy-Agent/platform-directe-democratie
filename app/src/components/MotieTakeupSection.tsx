import React, { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { showErrorToast } from '@/lib/apiError'
import { Gavel, Loader2, Undo2 } from 'lucide-react'

interface Takeup {
  id: string
  motion_id: string
  user_id: string
  party_name: string | null
  council_member_name: string | null
  created_at: string | null
}

interface MotieTakeupSectionProps {
  motionId: string
  /** Alleen burgermoties kunnen opgepakt worden. */
  motionType?: string | null
  policyColor?: string
}

/**
 * Raadsleden kunnen een motie oppakken om hem in de echte raadsvergadering
 * te bespreken. De lijst met wie dat gedaan heeft, is voor iedereen zichtbaar.
 *
 * De rol en de partij worden server-side uit het profiel gezet; de client
 * stuurt alleen motion_id en id.
 */
const MotieTakeupSection = ({ motionId, motionType, policyColor }: MotieTakeupSectionProps) => {
  const isBurgermotie = String(motionType || '').toLowerCase() === 'burgermotie'
  const { user, userProfile } = useAuth()
  const [takeups, setTakeups] = useState<Takeup[]>([])
  const [loading, setLoading] = useState(true)
  const [bezig, setBezig] = useState(false)

  const isRaadslid = String(userProfile?.user_role || '').toLowerCase() === 'raadslid'
  const eigen = takeups.find((t) => t.user_id === user?.id)

  const laden = useCallback(async () => {
    const { data, error } = await supabase
      .from('motion_takeups')
      .select('id, motion_id, user_id, party_name, council_member_name, created_at')
      .eq('motion_id', motionId)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Oppakken: laden mislukt:', error)
      setLoading(false)
      return
    }
    setTakeups((data || []) as Takeup[])
    setLoading(false)
  }, [motionId])

  useEffect(() => {
    setLoading(true)
    laden()
  }, [laden])

  const oppakken = async () => {
    if (!user || !isRaadslid) return
    setBezig(true)
    const { error } = await supabase.from('motion_takeups').insert({
      id: crypto.randomUUID(),
      motion_id: motionId,
      created_at: new Date().toISOString(),
    })
    setBezig(false)

    if (error) {
      if (error.status === 409) {
        toast.info('Je hebt deze motie al opgepakt.')
        await laden()
        return
      }
      showErrorToast(error, 'De motie kon niet worden opgepakt.')
      return
    }
    await laden()
    toast.success('De motie staat nu bij jouw opgepakte moties.')
  }

  const loslaten = async () => {
    if (!eigen) return
    setBezig(true)
    const { error } = await supabase.from('motion_takeups').delete().eq('id', eigen.id)
    setBezig(false)
    if (error) {
      showErrorToast(error, 'Loslaten mislukt.')
      return
    }
    await laden()
  }

  if (loading) return null
  if (!isBurgermotie) return null
  if (!takeups.length && !isRaadslid) return null

  return (
    <section
      className="rounded-[18px] border bg-surface p-5"
      style={{ borderColor: policyColor ? `${policyColor}55` : undefined }}
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ background: policyColor ? `${policyColor}1a` : 'var(--surface2)' }}
        >
          <Gavel className="h-4 w-4" style={{ color: policyColor || 'var(--petrol)' }} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[16px] font-semibold text-ink">
            In de raadsvergadering
          </h3>

          {takeups.length ? (
            <>
              <p className="mt-1 text-[13px] text-ink2">
                Deze motie is opgepakt door:
              </p>
              <ul className="mt-2 space-y-1.5">
                {takeups.map((t) => (
                  <li key={t.id} className="flex items-baseline gap-2 text-[13.5px]">
                    <span className="font-semibold text-ink">
                      {t.council_member_name || 'Raadslid'}
                    </span>
                    <span className="text-ink3">
                      {t.party_name ? t.party_name : 'partij onbekend'}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1 text-[13px] text-ink2">
              Nog niet opgepakt door een raadslid.
            </p>
          )}

          {isRaadslid && !eigen && (
            <Button
              onClick={oppakken}
              disabled={bezig}
              className="mt-3 w-full rounded-full"
              style={policyColor ? { backgroundColor: policyColor } : undefined}
            >
              {bezig ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Gavel className="mr-2 h-4 w-4" />}
              Ik neem deze motie mee
            </Button>
          )}

          {isRaadslid && eigen && (
            <div className="mt-3 space-y-2">
              <p className="text-[12.5px] font-medium text-petrol">
                Jij hebt deze motie opgepakt.
              </p>
              <button
                type="button"
                onClick={loslaten}
                disabled={bezig}
                className="inline-flex items-center gap-1.5 text-[12.5px] text-ink3 underline-offset-2 hover:text-ink hover:underline disabled:opacity-50"
              >
                {bezig ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Undo2 className="h-3.5 w-3.5" />}
                Loslaten
              </button>
            </div>
          )}

          {!user && (
            <p className="mt-2 text-[12.5px] text-ink3">
              Ben je raadslid? Log in om deze motie op te pakken.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

export default MotieTakeupSection
