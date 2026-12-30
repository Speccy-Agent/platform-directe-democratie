import React from 'react'
import { Calendar, MapPin, User } from 'lucide-react'
import { Motion } from '@/lib/supabase'
import { MotionCardView } from './MotionCard'
import type { VerzamelingItem } from '@/hooks/useGemeenteVerzameling'
import type { VoteStats } from '@/hooks/useVoteStats'
import type { GemeenteCardStats } from '@/hooks/useGemeenteCardStats'
import { motieCategorie, normaliseMotionType } from '@/constants/policyFields'
import { motionTypeLabel } from '@/constants/motionFilters'
import { isZelfdeTekst } from '@/lib/utils'

interface GemeenteMotionCardProps {
  item: VerzamelingItem
  onClick: (item: VerzamelingItem) => void
  stats?: GemeenteCardStats
}

/**
 * Zet een motie uit het gemeentelijke archief om naar hetzelfde model als
 * een platformmotie, zodat beide op dezelfde kaart getekend kunnen worden.
 */
export const naarCardMotion = (item: VerzamelingItem, categorie?: string): Motion => {
  // Sommige gemeenten zetten de volledige belofte zowel in de titel als
  // in de toelichting. Op de kaart staat de titel al, dus die toelichting
  // tonen we niet nog een keer.
  const toelichtingIsTitel = isZelfdeTekst(item.toelichting, item.title)
  const omschrijving =
    (item.shortDescription && !isZelfdeTekst(item.shortDescription, item.title)
      ? item.shortDescription
      : '') ||
    (!toelichtingIsTitel ? item.toelichting : '') ||
    (item.documentText ? item.documentText.slice(0, 400) : '')

  return {
    id: item.notubizId,
    title: item.title || '(zonder titel)',
    category: categorie || item.beleidsveld || 'Overig',
    type: item.motionType || 'Motie',
    status: item.status,
    days_remaining: 0,
    participant_count: 0,
    reaction_count: 0,
    author: item.indiener || item.partij || '',
    gemeente: item.gemeente,
    created_at: item.datum,
    updated_at: item.datum,
    voting_enabled: true,
    short_description: omschrijving,
    full_description: item.documentText,
  }
}

/**
 * De kaart van een archiefmotie op de gemeentepagina.
 *
 * De kaart is dezelfde als die van het platform, maar toont de gegevens die
 * het archief heeft: de raadsstemming, de indiener en de datum.
 */
const GemeenteMotionCard: React.FC<GemeenteMotionCardProps> = ({
  item,
  onClick,
  stats,
}) => {
  // De categorie bepaalt de kleur van de kaart: die loopt via
  // policyFieldColor() in de kaart zelf. Het archief schrijft verschillende
  // namen voor hetzelfde veld ('OMGEVING', 'Bestuur & Beleid'), dus we tonen
  // de canonieke naam. Heeft de motie geen herkenbaar beleidsveld, dan is
  // het type motie de categorie.
  const canoniek = item.beleidsveldCanoniek || ''
  const categorie = motieCategorie({
    beleidsveld: canoniek || item.beleidsveld,
    motionType: item.motionType,
  })
  const motion = naarCardMotion(item, categorie.naam)
  // Als de categorie het type motie is, is de typebadge overbodig.
  const typeBadge =
    categorie.naam === normaliseMotionType(item.motionType) ? null : motionTypeLabel(item.motionType)
  const indiener = item.indiener || item.partij || ''
  const datum = (item.datum || '').slice(0, 10)

  const heeftRaadsstemming = (item.aantalStemmen || 0) > 0

  const voteStats: VoteStats = heeftRaadsstemming
    ? {
        votes_voor: item.stemVoor || 0,
        votes_tegen: item.stemTegen || 0,
        votes_onthouden: item.stemOnthouden || 0,
        total_votes: item.aantalStemmen || 0,
      }
    : {
        votes_voor: stats?.votes_voor || 0,
        votes_tegen: stats?.votes_tegen || 0,
        votes_onthouden: 0,
        total_votes: stats?.voteCount || 0,
      }

  const meta = (
    <div className="flex items-center gap-4 text-xs text-muted-foreground">
      <div className="flex items-center gap-1">
        <MapPin className="w-3 h-3" />
        <span>{item.gemeente}</span>
      </div>
      {indiener && (
        <div className="flex items-center gap-1">
          <User className="w-3 h-3" />
          <span>{indiener}</span>
        </div>
      )}
      {datum && (
        <div className="flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          <span>{datum}</span>
        </div>
      )}
    </div>
  )

  return (
    <MotionCardView
      motion={motion}
      onMotionClick={() => onClick(item)}
      voteStats={voteStats}
      motionStats={{
        voteCount: stats?.voteCount || 0,
        commentCount: stats?.commentCount || 0,
      }}
      progressLabel={heeftRaadsstemming ? 'Raadsstemming' : 'Stemmen'}
      meta={meta}
      typeBadge={typeBadge}
    />
  )
}

export default GemeenteMotionCard
