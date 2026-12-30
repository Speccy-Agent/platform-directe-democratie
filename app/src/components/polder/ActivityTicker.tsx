import React, { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { supabase } from '@/integrations/comotie-api/client'

interface TickerItem {
  id: string
  naam: string
  tekst: string
  tijd: string
  href: string
  klein?: string
}

interface MotionRow {
  id: string
  slug: string | null
  title: string
  author: string | null
  type: string | null
  created_at: string
  participant_count: number | null
}

interface CommentRow {
  id: string
  motion_id: string
  comment_text: string | null
  created_at: string
  user_id: string | null
}

const MINUUT = 60_000

/** Zet een tijdstip om naar een korte, Nederlandse relatie. */
const relatieveTijd = (moment: number) => {
  if (!moment) return ''
  const verschil = Date.now() - moment
  if (verschil < MINUUT) return 'zojuist'
  if (verschil < 60 * MINUUT) return `${Math.floor(verschil / MINUUT)} min geleden`
  if (verschil < 24 * 60 * MINUUT) return `${Math.floor(verschil / (60 * MINUUT))} uur geleden`
  return `${Math.floor(verschil / (24 * 60 * MINUUT))} dagen geleden`
}

const knip = (tekst: string, max = 46) =>
  tekst.length <= max ? tekst : `${tekst.slice(0, max).trimEnd()}…`

/**
 * Fictieve reacties voor de live-ticker. De pool is bewust in dezelfde toon
 * geschreven als de rest van de site; per interval wordt één nieuwe reactie
 * bovenaan gezet zodat de balk blijft bewegen ook als de database stil is.
 */
const FICTIEVE_REACTIES: Array<{ naam: string; tekst: string }> = [
  { naam: 'Maria van den Berg', tekst: 'Dit helpt gezinnen echt verder.' },
  { naam: 'PietjeP', tekst: 'Als forens zou ik hier direct iets aan hebben.' },
  { naam: 'Sandra Jansen', tekst: 'Het centrum kan wel wat minder steen gebruiken.' },
  { naam: 'TechGuru2024', tekst: 'Andere gemeenten doen dit al jaren.' },
  { naam: 'Fietser040', tekst: 'De Hoofdstraat is echt niet meer veilig.' },
  { naam: 'EcoWarrior', tekst: 'Goed voor de portemonnee én het klimaat.' },
  { naam: 'Jeroen Kol', tekst: 'Eindelijk een voorstel dat niet blijft hangen in woorden.' },
  { naam: 'Lotte de Vries', tekst: 'Ik mis nog wel een duidelijk tijdpad.' },
  { naam: 'Bram Willems', tekst: 'Hier zit een echte vraag achter. Goed dat dit op tafel ligt.' },
  { naam: 'Nadia el Amrani', tekst: 'Kan iemand uitleggen hoe dit gefinancierd wordt?' },
  { naam: 'Rik van Dijk', tekst: 'Ik teken direct. Waar staat de petitie?' },
  { naam: 'Anneke Smit', tekst: 'Mijn buurt wacht hier al te lang op.' },
  { naam: 'Daan Visser', tekst: 'Prima idee, maar de uitvoering moet lokaal blijven.' },
  { naam: 'Yasmin Kaya', tekst: 'Dit is precies wat er ontbreekt in de wijk.' },
  { naam: 'Joost Bakker', tekst: 'Ik zie liever eerst een proef in twee straten.' },
  { naam: 'Marloes Hendriks', tekst: 'Sterk punt over de onderhoudskosten.' },
  { naam: 'Steef Aarts', tekst: 'Wat mij betreft gaat dit meteen door.' },
  { naam: 'Ines Mol', tekst: 'Goed onderbouwd, dit verdient meer aandacht.' },
  { naam: 'Thomas Verhoeven', tekst: 'Hoe verhoudt dit zich tot het bestaande beleid?' },
  { naam: 'Karin Bos', tekst: 'Eindelijk iemand die het concreet maakt.' },
]

/** Kleine deterministische PRNG zodat de volgorde per interval stabiel is. */
const mulberry = (seed: number) => {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const ActivityTicker = () => {
  const [fictief, setFictief] = useState<TickerItem[]>([])
  const [teller, setTeller] = useState(0)

  const { data } = useQuery({
    queryKey: ['ticker', 'feed'],
    queryFn: async (): Promise<{ moties: MotionRow[]; reacties: CommentRow[]; namen: Record<string, string> }> => {
      const [motiesRes, reactiesRes] = await Promise.all([
        supabase
          .from('motions')
          .select('id, slug, title, author, type, created_at, participant_count')
          .eq('is_draft', false)
          .order('created_at', { ascending: false })
          .limit(12),
        supabase
          .from('motion_comments')
          .select('id, motion_id, comment_text, created_at, user_id')
          .order('created_at', { ascending: false })
          .limit(8),
      ])

      if (motiesRes.error) console.error('Ticker: laden van moties mislukt:', motiesRes.error)
      if (reactiesRes.error) console.error('Ticker: laden van reacties mislukt:', reactiesRes.error)

      const reacties = (reactiesRes.data || []) as CommentRow[]
      const ids = [...new Set(reacties.map((r) => r.user_id).filter(Boolean))] as string[]
      let namen: Record<string, string> = {}
      if (ids.length) {
        const profielen = await supabase
          .from('profiles')
          .select('id, display_name, full_name, username')
          .in('id', ids)
        if (!profielen.error) {
          const rijen = (profielen.data || []) as Array<{
            id: string
            display_name: string | null
            full_name: string | null
            username: string | null
          }>
          namen = rijen.reduce<Record<string, string>>((acc, p) => {
            acc[p.id] = p.display_name || p.full_name || p.username || 'Iemand'
            return acc
          }, {})
        }
      }

      return { moties: (motiesRes.data || []) as MotionRow[], reacties, namen }
    },
    refetchInterval: 60_000,
  })

  const moties = useMemo(() => data?.moties || [], [data])

  /** Echte activiteit uit de database: moties en geplaatste reacties. */
  const echteItems = useMemo<TickerItem[]>(() => {
    const motorRoute = (m: MotionRow) => `/motie/${m.slug || m.id}`
    const perMotie = new Map(moties.map((m) => [m.id, m]))

    const reacties = (data?.reacties || []).map<TickerItem>((r) => {
      const motie = perMotie.get(r.motion_id)
      const naam = (r.user_id && data?.namen[r.user_id]) || 'Iemand'
      const tekst = r.comment_text ? `“${knip(r.comment_text)}”` : 'reageerde'
      return {
        id: `reactie-${r.id}`,
        naam,
        tekst,
        tijd: relatieveTijd(new Date(r.created_at).getTime()),
        href: motie ? motorRoute(motie) : '/moties',
        klein: motie ? `op “${knip(motie.title, 38)}”` : undefined,
      }
    })

    const motieItems = moties.slice(0, 6).map<TickerItem>((motie) => ({
      id: `motie-${motie.id}`,
      naam: motie.author || 'Iemand',
      tekst:
        motie.type === 'burgerinitiatief'
          ? `diende een burgerinitiatief in: “${knip(motie.title, 38)}”`
          : motie.type === 'raadsmotie'
            ? `diende een raadsmotie in: “${knip(motie.title, 38)}”`
            : motie.type === 'burgermotie'
              ? `diende een burgermotie in: “${knip(motie.title, 38)}”`
              : motie.participant_count && motie.participant_count > 0
                ? `nam deel aan “${knip(motie.title, 38)}”`
                : `plaatste “${knip(motie.title, 38)}”`,
      tijd: relatieveTijd(new Date(motie.created_at).getTime()),
      href: motorRoute(motie),
    }))

    return [...reacties, ...motieItems]
  }, [data, moties])

  /**
   * Nieuwe fictieve reactie per 7 seconden. De combinatie van naam, tekst en
   * motie schuift op met een teller, zodat hetzelfde paar niet meteen terugkomt.
   */
  useEffect(() => {
    const voegToe = (n: number) => {
      const rnd = mulberry(Date.now() + n * 7919)
      const basis = Math.floor(rnd() * FICTIEVE_REACTIES.length)
      const { naam, tekst } = FICTIEVE_REACTIES[(basis + n) % FICTIEVE_REACTIES.length]
      const motie = moties.length
        ? moties[Math.floor(rnd() * Math.min(moties.length, 8))]
        : null
      const item: TickerItem = {
        id: `fictief-${Date.now()}-${n}`,
        naam,
        tekst: `“${tekst}”`,
        tijd: 'zojuist',
        href: motie ? `/motie/${motie.slug || motie.id}` : '/moties',
        klein: motie ? `op “${knip(motie.title, 36)}”` : 'op een motie',
      }
      setFictief((huidig) => [item, ...huidig].slice(0, 10))
    }

    voegToe(teller)
    const timer = window.setInterval(() => {
      setTeller((t) => {
        voegToe(t + 1)
        return t + 1
      })
    }, 7000)

    return () => window.clearInterval(timer)
  }, [moties.length])

  const items = useMemo<TickerItem[]>(() => {
    const gezien = new Set<string>()
    const samen = [...fictief, ...echteItems]
    return samen
      .filter((item) => {
        const sleutel = `${item.naam}|${item.tekst}`
        if (gezien.has(sleutel)) return false
        gezien.add(sleutel)
        return true
      })
      .slice(0, 16)
  }, [fictief, echteItems])

  if (!items.length) return null

  // Voldoende tijd voor de langste tekst; bij meer items schuift de balk sneller.
  const duur = Math.max(34, items.length * 5.4)
  const trackStyle = { '--ticker-duur': `${duur}s` } as React.CSSProperties

  const renderItem = (item: TickerItem, kopie: boolean) => (
    <Link
      key={`${item.id}${kopie ? '-k' : ''}`}
      to={item.href}
      tabIndex={kopie ? -1 : 0}
      aria-hidden={kopie ? true : undefined}
      className="ticker-item group/item inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-ink2 transition-colors hover:bg-surface2 hover:text-ink"
    >
      <span className="text-ink3 group-hover/item:text-petrol">•</span>
      <span className="truncate">
        <b className="font-semibold text-ink">{item.naam}</b> {item.tekst}
        {item.klein ? <span className="text-ink3"> {item.klein}</span> : null}
        <span className="ml-1 text-ink3">{item.tijd}</span>
      </span>
    </Link>
  )

  return (
    <div className="border-b border-rule bg-surface text-[13px]">
      <div className="mx-auto flex max-w-[1240px] items-center gap-5 px-6" style={{ height: 38 }}>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-petrol">
          <i className="block h-[7px] w-[7px] animate-pulse rounded-full bg-petrol" aria-hidden="true" />
          Live
        </span>
        <div
          className="ticker-viewport min-w-0 flex-1 overflow-hidden"
          style={{
            maskImage: 'linear-gradient(90deg, transparent, #000 4%, #000 94%, transparent)',
            WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 4%, #000 94%, transparent)',
          }}
        >
          <div className="ticker-track flex w-max items-center gap-5 whitespace-nowrap" style={trackStyle}>
            <div className="flex items-center gap-5">{items.map((item) => renderItem(item, false))}</div>
            <div className="flex items-center gap-5" aria-hidden="true">
              {items.map((item) => renderItem(item, true))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ActivityTicker
