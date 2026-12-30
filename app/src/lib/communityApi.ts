/**
 * API-laag voor de community-module.
 *
 * Alle data komt binnen via de ComMotie-client (`supabase.rpc(...)`), net
 * als de rest van de app. De backend bouwt de volgende RPC's:
 *
 *   rpc('dao_list_ideeen',   { p_status?, p_sort?, p_limit?, p_offset? })
 *   rpc('dao_get_idee',      { p_id })
 *   rpc('dao_create_idee',   { p_titel, p_body, p_deadline, p_quorum?, p_drempel_pct? })
 *   rpc('dao_vote_idee',     { p_idee_id, p_keuze })
 *   rpc('dao_create_comment',{ p_idee_id, p_body, p_parent_comment_id? })
 *   rpc('dao_vote_comment',  { p_comment_id, p_richting })
 *   rpc('dao_stats')
 *
 * De normalizers hieronder zijn bewust tolerant: als de backend een veld
 * een andere naam geeft, wordt het alsnog herkend. Zo hoeft de frontend
 * niet te wijzigen zodra de API-kant is af.
 */

import { supabase } from '@/integrations/comotie-api/client'
import { brand } from '@/config/branding'
import {
  CommunityComment,
  CommunityCommentDirection,
  CommunityIdea,
  CommunityIdeaDetail,
  CommunityIdeaFilters,
  CommunityIdeaSort,
  CommunityIdeaStatus,
  CommunityStats,
  CommunityTask,
  CommunityTaskStatus,
  CommunityVoteChoice,
  CommunityVoteCounts,
} from '@/types/community'

// ------------------------------------------------------------ helpers

type RawRecord = Record<string, unknown>

const asRecord = (value: unknown): RawRecord =>
  value && typeof value === 'object' ? (value as RawRecord) : {}

const firstOf = (obj: RawRecord, keys: string[]): unknown => {
  for (const key of keys) {
    const value = obj[key]
    if (value !== undefined && value !== null && value !== '') return value
  }
  return undefined
}

const asString = (obj: RawRecord, keys: string[], fallback = ''): string => {
  const value = firstOf(obj, keys)
  if (value === undefined) return fallback
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return fallback
}

const asNumber = (obj: RawRecord, keys: string[], fallback = 0): number => {
  const value = firstOf(obj, keys)
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return fallback
}

const asBoolean = (obj: RawRecord, keys: string[], fallback = false): boolean => {
  const value = firstOf(obj, keys)
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    if (['true', '1', 'ja', 'yes'].includes(value.toLowerCase())) return true
    if (['false', '0', 'nee', 'no'].includes(value.toLowerCase())) return false
  }
  return fallback
}

const STATUS_MAP: Record<string, CommunityIdeaStatus> = {
  open: 'open',
  lopend: 'open',
  gesloten: 'gesloten',
  closed: 'gesloten',
  doorgangen: 'doorgangen',
  goedgekeurd: 'doorgangen',
  accepted: 'doorgangen',
  afgewezen: 'afgewezen',
  rejected: 'afgewezen',
  geimplementeerd: 'geimplementeerd',
  implemented: 'geimplementeerd',
}

export const normalizeStatus = (value: unknown): CommunityIdeaStatus => {
  if (typeof value !== 'string') return 'open'
  return STATUS_MAP[value.toLowerCase()] ?? 'open'
}

const TASK_STATUS_MAP: Record<string, CommunityTaskStatus> = {
  open: 'open',
  todo: 'open',
  bijzijnder: 'in_progress',
  bezig: 'in_progress',
  in_progress: 'in_progress',
  doing: 'in_progress',
  klaar: 'klaar',
  done: 'klaar',
  afgerond: 'klaar',
}

const normalizeTaskStatus = (value: unknown): CommunityTaskStatus => {
  if (typeof value !== 'string') return 'open'
  return TASK_STATUS_MAP[value.toLowerCase()] ?? 'open'
}

const normalizeVoteChoice = (value: unknown): CommunityVoteChoice | null => {
  if (value === 'voor' || value === 'tegen' || value === 'onthouden') return value
  return null
}

const normalizeCommentDirection = (value: unknown): CommunityCommentDirection | null => {
  if (value === 'up' || value === 'down') return value
  return null
}

/** Geeft de maker een leesbare naam; zonder naam valt de tekst terug. */
const normalizeMaker = (obj: RawRecord, fallback = brand.name): string => {
  const maker = asString(obj, [
    'maker',
    'maker_naam',
    'maker_naam_community',
    'auteur',
    'author',
    'display_name',
    'name',
    'username',
  ])
  if (!maker) return fallback
  if (maker.toLowerCase() === brand.name.toLowerCase()) return brand.name
  return maker
}

const normalizeVotes = (obj: RawRecord, nested?: unknown): CommunityVoteCounts => {
  const nestedVotes = nested
    ? asRecord(nested)
    : asRecord(firstOf(obj, ['votes', 'telling', 'stemmen', 'vote_counts']))
  return {
    voor: asNumber(nestedVotes, ['voor', 'for', 'yes'], asNumber(obj, ['aantal_voor', 'votes_voor', 'voor', 'stemmen_voor'], 0)),
    tegen: asNumber(nestedVotes, ['tegen', 'against', 'no'], asNumber(obj, ['aantal_tegen', 'votes_tegen', 'tegen', 'stemmen_tegen'], 0)),
    onthouden: asNumber(nestedVotes, ['onthouden', 'abstain'], asNumber(obj, ['aantal_onthouden', 'votes_onthouden', 'onthouden', 'stemmen_onthouden'], 0)),
  }
}

const normalizeDeadline = (obj: RawRecord): string | null => {
  const value = firstOf(obj, ['deadline', 'deadline_date', 'sluit_datum', 'stemb_sluit', 'stem_sluit', 'closes_at'])
  if (typeof value === 'string' && value.trim()) return value
  if (value instanceof Date) return value.toISOString()
  return null
}

/** Normaliseert één idee-record uit de API. */
export const normalizeIdea = (raw: unknown): CommunityIdea => {
  const obj = asRecord(raw)
  const votes = normalizeVotes(obj)

  const rawComments = firstOf(obj, ['comments', 'reacties'])
  const commentCount = asNumber(
    obj,
    ['comment_count', 'comments_count', 'aantal_comments', 'aantal_reacties', 'reactie_count'],
    Array.isArray(rawComments) ? rawComments.length : 0,
  )

  return {
    id: asString(obj, ['id', 'idee_id', 'uuid']),
    titel: asString(obj, ['titel', 'title', 'name'], 'Naamloos idee'),
    body: asString(obj, ['body', 'toelichting', 'beschrijving', 'description', 'short_description', 'tekst']),
    status: normalizeStatus(firstOf(obj, ['status', 'state'])),
    maker: normalizeMaker(obj),
    deadline: normalizeDeadline(obj),
    quorum: asNumber(obj, ['quorum', 'quorum_size', 'benodigde_stemmen'], 0),
    drempel_pct: asNumber(obj, ['drempel_pct', 'threshold_pct', 'drempel', 'threshold'], 50),
    created_at: asString(obj, ['created_at', 'aangemaakt_op', 'submitted_at', 'date']),
    votes,
    comment_count: commentCount,
    live_url: asString(obj, ['live_url', 'live_link', 'implementatie_url', 'url']) || null,
  }
}

/** Normaliseert één comment-record uit de API. */
const normalizeComment = (raw: unknown, mijnVotes: Record<string, CommunityCommentDirection>): CommunityComment => {
  const obj = asRecord(raw)
  const id = asString(obj, ['id', 'comment_id', 'uuid'])

  const role = asString(obj, ['role', 'auteur_rol']).toLowerCase()
  const isAgentComment = role === 'agent' || role === 'beheerder'
  const maker = isAgentComment ? brand.name : normalizeMaker(obj, 'Gebruiker')
  const isAgent =
    asBoolean(obj, ['is_agent', 'is_comotie', 'agent', 'is_beheerder', 'is_admin']) ||
    isAgentComment

  const upvotes = asNumber(obj, ['upvotes', 'up', 'likes', 'positief', 'voor'], 0)
  const downvotes = asNumber(obj, ['downvotes', 'down', 'dislikes', 'negatief', 'tegen'], 0)

  return {
    id,
    idee_id: asString(obj, ['idee_id', 'idea_id', 'idea']),
    parent_comment_id: asString(obj, ['parent_comment_id', 'parent_id', 'bovenliggende_id']) || null,
    body: asString(obj, ['body', 'tekst', 'text', 'inhoud', 'comment_text']),
    maker,
    is_agent: isAgent,
    created_at: asString(obj, ['created_at', 'aangemaakt_op', 'date']),
    upvotes,
    downvotes,
    mijn_vote:
      normalizeCommentDirection(firstOf(obj, ['mijn_vote', 'my_vote', 'mijn_stem'])) ??
      mijnVotes[id] ??
      null,
    replies: [],
  }
}

/** Groepeer comments in threads (parent -> replies). */
export const threadComments = (comments: CommunityComment[]): CommunityComment[] => {
  const byId = new Map<string, CommunityComment>()
  comments.forEach((comment) => byId.set(comment.id, comment))

  const roots: CommunityComment[] = []
  comments.forEach((comment) => {
    const parent = comment.parent_comment_id ? byId.get(comment.parent_comment_id) : undefined
    if (parent) {
      parent.replies = [...parent.replies, comment]
    } else {
      roots.push(comment)
    }
  })

  const sortByDate = (a: CommunityComment, b: CommunityComment) =>
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()

  roots.forEach((root) => {
    root.replies = [...root.replies].sort(sortByDate)
  })

  return roots.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
}

/** Normaliseert het taakblok bij een idee. */
const normalizeTask = (raw: unknown): CommunityTask | null => {
  if (!raw || typeof raw !== 'object') return null
  const obj = asRecord(raw)
  const titel = asString(obj, ['titel', 'title', 'name'])
  if (!titel) return null
  return {
    id: asString(obj, ['id', 'task_id', 'uuid']),
    titel,
    status: normalizeTaskStatus(firstOf(obj, ['status', 'state'])),
    live_url: asString(obj, ['live_url', 'live_link', 'url', 'implementatie_url']) || null,
    beschrijving: asString(obj, ['omschrijving', 'beschrijving', 'description', 'body']) || null,
  }
}

const normalizeMijnCommentVotes = (raw: unknown): Record<string, CommunityCommentDirection> => {
  const result: Record<string, CommunityCommentDirection> = {}
  if (!raw || typeof raw !== 'object') return result
  const obj = asRecord(raw)
  Object.entries(obj).forEach(([key, value]) => {
    const direction = normalizeCommentDirection(value)
    if (direction) result[key] = direction
  })
  return result
}

/** Telt alle comments inclusief de geneste reacties. */
export const countComments = (comments: CommunityComment[]): number =>
  comments.reduce((total, comment) => total + 1 + countComments(comment.replies), 0)

// ------------------------------------------------------------ rpc-callers

/**
 * Voert een RPC uit en gooit een Error met de servermelding wanneer de
 * RPC faalt (bijvoorbeeld omdat die nog niet bestaat). De UI vangt dit
 * af en toont een vriendelijke fouttoestand.
 */
export const callRpc = async <T,>(name: string, args?: Record<string, unknown>): Promise<T> => {
  const { data, error } = await supabase.rpc(name, args)

  if (error) {
    const message =
      error.message && error.message.trim()
        ? error.message
        : 'De community-functie is op dit moment niet beschikbaar.'
    const failure = new Error(message) as Error & { status?: number; code?: string }
    failure.status = error.status
    failure.code = error.code
    throw failure
  }

  return (data ?? null) as T
}

// ------------------------------------------------------------ endpoints

/**
 * De API verwacht de argumenten zonder `p_`-prefix (`status`, `sort`,
 * `limit`, `offset`). We sturen beide varianten mee: extra sleutels worden
 * door de server genegeerd, zo werkt de frontend zodra de API overgaat op
 * de `p_`-benaming uit de specificatie.
 */
const SORT_API: Record<CommunityIdeaSort, string> = {
  nieuwste: 'nieuw',
  stemmen: 'stemmen',
}

export const listCommunityIdeas = async (
  filters: CommunityIdeaFilters,
): Promise<CommunityIdea[]> => {
  const limit = filters.limit ?? 50
  const offset = filters.offset ?? 0

  const args: Record<string, unknown> = {
    p_sort: filters.sort,
    p_limit: limit,
    p_offset: offset,
    sort: SORT_API[filters.sort] ?? 'nieuw',
    limit,
    offset,
  }
  if (filters.status) {
    args.p_status = filters.status
    args.status = filters.status
  }

  const raw = await callRpc<unknown>('dao_list_ideeen', args)
  const rawRecord = asRecord(raw)
  const rows = Array.isArray(raw)
    ? raw
    : Array.isArray(rawRecord.ideen)
      ? (rawRecord.ideen as unknown[])
      : Array.isArray(rawRecord.ideas)
        ? (rawRecord.ideas as unknown[])
        : []
  return rows.map(normalizeIdea).filter((idea) => Boolean(idea.id))
}

export const getCommunityIdea = async (id: string): Promise<CommunityIdeaDetail> => {
  const raw = await callRpc<unknown>('dao_get_idee', { p_id: id, id })
  const obj = asRecord(raw)

  const ideeRaw = firstOf(obj, ['idee', 'idea', 'idee_record']) ?? obj
  const idee = normalizeIdea(ideeRaw)

  // De API levert de tellingen in `telling`; `votes` is de alternatieve naam.
  const telling = firstOf(obj, ['telling', 'votes', 'stemmen'])
  const votes = normalizeVotes(asRecord(ideeRaw), telling)

  const mijnCommentVotes = normalizeMijnCommentVotes(
    firstOf(obj, ['mijn_comment_votes', 'my_comment_votes']),
  )

  const rawComments = firstOf(obj, ['comments', 'reacties'])
  const commentList = Array.isArray(rawComments) ? rawComments : []
  const comments = threadComments(commentList.map((c) => normalizeComment(c, mijnCommentVotes)))

  const taak = normalizeTask(firstOf(obj, ['taak', 'task']))

  const tellingRecord = asRecord(telling)
  const quorum = asNumber(obj, ['quorum'], asNumber(tellingRecord, ['quorum'], idee.quorum))
  const drempel = asNumber(
    obj,
    ['drempel_pct', 'threshold_pct'],
    asNumber(tellingRecord, ['drempel_pct', 'threshold_pct'], idee.drempel_pct),
  )

  return {
    idee: { ...idee, votes, quorum, drempel_pct: drempel },
    votes,
    quorum,
    drempel_pct: drempel,
    comments,
    taak,
    mijn_stem: normalizeVoteChoice(firstOf(obj, ['mijn_stem', 'my_vote', 'mijn_stemming'])),
    mijn_comment_votes: mijnCommentVotes,
  }
}

export interface CreateCommunityIdeaInput {
  titel: string
  body: string
  deadline: string
  quorum?: number
  drempel_pct?: number
}

export const createCommunityIdea = async (
  input: CreateCommunityIdeaInput,
): Promise<CommunityIdea> => {
  const args: Record<string, unknown> = {
    p_titel: input.titel,
    p_body: input.body,
    p_deadline: input.deadline,
    titel: input.titel,
    body: input.body,
    deadline: input.deadline,
  }
  if (typeof input.quorum === 'number') {
    args.p_quorum = input.quorum
    args.quorum = input.quorum
  }
  if (typeof input.drempel_pct === 'number') {
    args.p_drempel_pct = input.drempel_pct
    args.drempel_pct = input.drempel_pct
  }

  const raw = await callRpc<unknown>('dao_create_idee', args)
  const obj = asRecord(raw)
  const record = firstOf(obj, ['idee', 'idea']) ?? raw
  return normalizeIdea(record)
}

export const voteCommunityIdea = async (
  ideeId: string,
  keuze: CommunityVoteChoice,
): Promise<{ votes: CommunityVoteCounts; mijn_stem: CommunityVoteChoice | null }> => {
  const raw = await callRpc<unknown>('dao_vote_idee', {
    p_idee_id: ideeId,
    p_keuze: keuze,
    idee_id: ideeId,
    keuze,
  })
  const obj = asRecord(raw)
  const votes = normalizeVotes(obj, firstOf(obj, ['votes', 'telling']))
  return {
    votes,
    mijn_stem:
      normalizeVoteChoice(firstOf(obj, ['mijn_stem', 'my_vote', 'keuze'])) ?? keuze,
  }
}

export const createCommunityComment = async (
  ideeId: string,
  body: string,
  parentCommentId?: string,
): Promise<CommunityComment> => {
  const args: Record<string, unknown> = {
    p_idee_id: ideeId,
    p_body: body,
    idee_id: ideeId,
    body,
  }
  if (parentCommentId) {
    args.p_parent_comment_id = parentCommentId
    args.parent_comment_id = parentCommentId
  }

  const raw = await callRpc<unknown>('dao_create_comment', args)
  const obj = asRecord(raw)
  const record = firstOf(obj, ['comment', 'reactie']) ?? raw
  return normalizeComment(record, {})
}

export const voteCommunityComment = async (
  commentId: string,
  richting: CommunityCommentDirection,
): Promise<{ upvotes: number; downvotes: number; mijn_vote: CommunityCommentDirection }> => {
  const raw = await callRpc<unknown>('dao_vote_comment', {
    p_comment_id: commentId,
    p_richting: richting,
    comment_id: commentId,
    richting,
  })
  const obj = asRecord(raw)
  return {
    upvotes: asNumber(obj, ['upvotes', 'up', 'teller', 'count'], 0),
    downvotes: asNumber(obj, ['downvotes', 'down'], 0),
    mijn_vote:
      normalizeCommentDirection(firstOf(obj, ['mijn_vote', 'mijn_richting', 'my_vote', 'richting'])) ??
      richting,
  }
}

export const getCommunityStats = async (): Promise<CommunityStats> => {
  const raw = await callRpc<unknown>('dao_stats')
  const obj = asRecord(raw)

  const ideen = asRecord(firstOf(obj, ['ideen', 'ideas']))
  const stemmen = asRecord(firstOf(obj, ['stemmen', 'votes']))

  const perStatus: Record<string, number> = {}
  const rawPerStatus = asRecord(
    firstOf(ideen, ['per_status', 'perStatus']) ?? firstOf(obj, ['per_status', 'perStatus']),
  )
  Object.entries(rawPerStatus).forEach(([key, value]) => {
    const parsed = typeof value === 'number' ? value : Number(value)
    perStatus[key] = Number.isFinite(parsed) ? parsed : 0
  })

  return {
    per_status: perStatus,
    totaal_stemmen: asNumber(
      stemmen,
      ['totaal', 'total'],
      asNumber(obj, ['totaal_stemmen', 'total_votes', 'stemmen'], 0),
    ),
    totaal_ideeen: asNumber(
      ideen,
      ['totaal', 'total'],
      asNumber(obj, ['totaal_ideeen', 'total_ideas', 'ideeen'], 0),
    ),
  }
}
