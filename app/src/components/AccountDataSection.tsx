import React, { useState } from 'react'
import { API_BASE } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'

/**
 * AVG-paneel in het profiel: gegevens downloaden of het account laten
 * verwijderen. De server doet het zware werk; deze knop roept alleen aan.
 */
export const AccountDataSection = () => {
  const [bezig, setBezig] = useState<'export' | 'delete' | null>(null)

  const exporteer = async () => {
    setBezig('export')
    try {
      const res = await fetch(`${API_BASE}/account/export`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        throw new Error(json?.error?.message || 'Export mislukt')
      }
      const blob = new Blob([JSON.stringify(json.data, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `comotie-gegevens-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Export mislukt')
    } finally {
      setBezig(null)
    }
  }

  const verwijder = async () => {
    const ok = window.confirm(
      'Weet je zeker dat je je account wilt verwijderen? Je stemmen, likes en notificaties verdwijnen. Je reacties blijven nog staan tot ze twee jaar oud zijn, met de vermelding "Account verwijderd". Dit kan niet ongedaan worden gemaakt.',
    )
    if (!ok) return
    setBezig('delete')
    try {
      const res = await fetch(`${API_BASE}/account/delete`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bevestig: true }),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        throw new Error(json?.error?.message || 'Verwijderen mislukt')
      }
      window.location.href = '/'
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Verwijderen mislukt')
    } finally {
      setBezig(null)
    }
  }

  return (
    <section className="rounded-[18px] border border-rule bg-surface p-5">
      <h2 className="font-display text-[18px] font-semibold text-ink">
        Je gegevens
      </h2>
      <p className="mt-1 text-sm text-ink2">
        Je kunt een kopie van je gegevens downloaden of je account laten
        verwijderen. In het{' '}
        <a href="/privacy-voorwaarden" className="text-petrol underline">
          privacybeleid
        </a>{' '}
        staat precies wat er bewaard wordt en hoe lang.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={exporteer} disabled={bezig !== null}>
          {bezig === 'export' ? 'Bezig...' : 'Download mijn gegevens'}
        </Button>
        <Button variant="ghost" onClick={verwijder} disabled={bezig !== null}>
          {bezig === 'delete' ? 'Bezig...' : 'Verwijder mijn account'}
        </Button>
      </div>
    </section>
  )
}

export default AccountDataSection
