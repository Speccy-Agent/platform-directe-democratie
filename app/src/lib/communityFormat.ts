/**
 * Presentatie-helpers voor de community-module (Nederlandse teksten).
 */

import { differenceInCalendarDays, format } from 'date-fns'
import { nl } from 'date-fns/locale'
import { brand } from '@/config/branding'
import {
  CommunityIdeaStatus,
  CommunityTaskStatus,
  CommunityVoteCounts,
} from '@/types/community'

export const STATUS_LABELS: Record<CommunityIdeaStatus, string> = {
  open: 'Open',
  gesloten: 'Gesloten',
  doorgangen: 'Doorgangen',
  afgewezen: 'Afgestemd',
  geimplementeerd: 'Geïmplementeerd',
}

/** Extra (niet-officiële) statussen die we in de UI ook tonen. */
export const STATUS_DESCRIPTIONS: Record<CommunityIdeaStatus, string> = {
  open: 'De stemming loopt nog.',
  gesloten: 'De stemming is gesloten, de uitslag wordt bekeken.',
  doorgangen: `De community heeft voor gestemd; ${brand.name} bekijkt de uitvoering.`,
  afgewezen: 'Er is onvoldoende steun; het idee is afgestemd.',
  geimplementeerd: `Het idee staat live op ${brand.name}.`,
}

export const statusBadgeClass = (status: CommunityIdeaStatus): string => {
  switch (status) {
    case 'open':
      return 'border-rule bg-surface2 text-petrol'
    case 'doorgangen':
      return 'border-transparent bg-groen text-white'
    case 'geimplementeerd':
      return 'border-transparent bg-petrol2 text-white'
    case 'afgewezen':
      return 'border-rule bg-surface2 text-ink3'
    case 'gesloten':
    default:
      return 'border-rule bg-surface2 text-ink2'
  }
}

export const TASK_STATUS_LABELS: Record<CommunityTaskStatus, string> = {
  open: 'Open',
  in_progress: 'In behandeling',
  klaar: 'Klaar',
}

export const formatDate = (value: string | null | undefined): string => {
  if (!value) return 'Onbekend'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Onbekend'
  return format(date, 'd MMMM yyyy', { locale: nl })
}

export interface DeadlineInfo {
  /** Bijvoorbeeld "stemming sluit over 3 dagen". */
  label: string
  daysLeft: number
  closed: boolean
}

/** Bouwt de deadline-tekst voor een idee. */
export const deadlineInfo = (deadline: string | null | undefined): DeadlineInfo => {
  if (!deadline) {
    return { label: 'Geen deadline', daysLeft: 0, closed: true }
  }

  const date = new Date(deadline)
  if (Number.isNaN(date.getTime())) {
    return { label: 'Geen deadline', daysLeft: 0, closed: true }
  }

  const daysLeft = differenceInCalendarDays(date, new Date())

  if (daysLeft < 0) {
    const days = Math.abs(daysLeft)
    return {
      label: `stemming sloot ${days === 1 ? '1 dag' : `${days} dagen`} geleden`,
      daysLeft,
      closed: true,
    }
  }

  if (daysLeft === 0) {
    return { label: 'stemming sluit vandaag', daysLeft, closed: false }
  }

  return {
    label: `stemming sluit over ${daysLeft} ${daysLeft === 1 ? 'dag' : 'dagen'}`,
    daysLeft,
    closed: false,
  }
}

/** Percentage "voor" op basis van de stemmen voor en tegen (onthouden telt niet mee). */
export const voorPercentage = (votes: CommunityVoteCounts): number => {
  const totaal = votes.voor + votes.tegen
  if (totaal <= 0) return 0
  return Math.round((votes.voor / totaal) * 100)
}

/** Percentage "voor" op basis van alle stemmen inclusief onthouden. */
export const voorPercentageInclusiefOnthouden = (votes: CommunityVoteCounts): number => {
  const totaal = votes.voor + votes.tegen + votes.onthouden
  if (totaal <= 0) return 0
  return Math.round((votes.voor / totaal) * 100)
}

/** Totaal aantal uitgebrachte stemmen (inclusief onthouden). */
export const totalVotes = (votes: CommunityVoteCounts): number =>
  votes.voor + votes.tegen + votes.onthouden

/**
 * Aantal stemmen dat meetelt voor het quorum: voor + tegen.
 * Onthoudingen tellen niet mee (zo rekent de API ook).
 */
export const castVotes = (votes: CommunityVoteCounts): number =>
  votes.voor + votes.tegen
