/**
 * Types voor de community-owned DAO-module ("Community").
 *
 * De backend levert de data via RPC's (dao_list_ideeen, dao_get_idee, ...).
 * De records die de API teruggeeft worden in src/lib/communityApi.ts
 * genormaliseerd naar de interfaces hieronder, zodat de rest van de
 * frontend één stabiel datamodel heeft.
 */

/** Status van een community-idee (komt overeen met de status van de RPC). */
export type CommunityIdeaStatus =
  | 'open'
  | 'gesloten'
  | 'doorgangen'
  | 'afgewezen'
  | 'geimplementeerd'

/** Mogelijke stemmen op een idee. */
export type CommunityVoteChoice = 'voor' | 'tegen' | 'onthouden'

/** Richting van een comment-stem. */
export type CommunityCommentDirection = 'up' | 'down'

/** Status van de taak die bij een idee hoort. */
export type CommunityTaskStatus = 'open' | 'in_progress' | 'klaar'

/** Sortering van het idee-overzicht. */
export type CommunityIdeaSort = 'nieuwste' | 'stemmen'

export interface CommunityVoteCounts {
  voor: number
  tegen: number
  onthouden: number
}

export interface CommunityIdea {
  id: string
  /** Titel van het idee. */
  titel: string
  /** Korte toelichting (body). */
  body: string
  status: CommunityIdeaStatus
  /** Naam van de maker; de merknaam als de maker anoniem of systeem is. */
  maker: string
  /** ISO-datums waarop de stemming sluit. */
  deadline: string | null
  /** Minimum aantal stemmen dat nodig is voor een geldige uitslag. */
  quorum: number
  /** Percentage "voor" dat nodig is om het idee te laten doorgaan. */
  drempel_pct: number
  /** ISO-datum van aanmaken. */
  created_at: string
  votes: CommunityVoteCounts
  /** Aantal reacties op het idee. */
  comment_count: number
  /** Link naar de live implementatie (als die er is). */
  live_url: string | null
}

export interface CommunityComment {
  id: string
  idee_id: string
  parent_comment_id: string | null
  body: string
  maker: string
  /** true als de comment van de agent/beheerder komt. */
  is_agent: boolean
  created_at: string
  upvotes: number
  downvotes: number
  /** De eigen stem op deze comment (als je er een hebt uitgebracht). */
  mijn_vote: CommunityCommentDirection | null
  /** Geneste reacties (één niveau diep gerenderd). */
  replies: CommunityComment[]
}

export interface CommunityTask {
  id: string
  titel: string
  status: CommunityTaskStatus
  /** Link naar de live implementatie. */
  live_url: string | null
  beschrijving: string | null
}

export interface CommunityIdeaDetail {
  idee: CommunityIdea
  votes: CommunityVoteCounts
  quorum: number
  drempel_pct: number
  comments: CommunityComment[]
  taak: CommunityTask | null
  mijn_stem: CommunityVoteChoice | null
  /** Map van comment-id naar de eigen stem. */
  mijn_comment_votes: Record<string, CommunityCommentDirection>
}

export interface CommunityStats {
  per_status: Record<string, number>
  totaal_stemmen: number
  totaal_ideeen: number
}

/** Filters voor het overzicht. */
export interface CommunityIdeaFilters {
  /** undefined = alle statussen. */
  status?: CommunityIdeaStatus
  sort: CommunityIdeaSort
  limit?: number
  offset?: number
}
