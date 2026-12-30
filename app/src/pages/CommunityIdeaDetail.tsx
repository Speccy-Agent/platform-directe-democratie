import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  Check,
  Clock,
  Minus,
  ThumbsDown,
  ThumbsUp,
  User,
} from 'lucide-react'
import SEO from '@/components/SEO'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import CommunityComments from '@/components/community/CommunityComments'
import CommunityStatusBadge from '@/components/community/CommunityStatusBadge'
import CommunityTaskBlock from '@/components/community/CommunityTaskBlock'
import { useAuth } from '@/contexts/AuthContext'
import { useCommunityIdea, useVoteCommunityIdea } from '@/hooks/useCommunityIdea'
import { getErrorMessage } from '@/lib/apiError'
import { countComments } from '@/lib/communityApi'
import { brand } from '@/config/branding'
import {
  castVotes,
  deadlineInfo,
  formatDate,
  totalVotes,
  voorPercentage,
} from '@/lib/communityFormat'
import { CommunityVoteChoice } from '@/types/community'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

/** Simpel aftellen tot de deadline. */
const useCountdown = (deadline: string | null | undefined) => {
  const compute = () => {
    if (!deadline) return { expired: true, days: 0, hours: 0, minutes: 0 }
    const target = new Date(deadline).getTime()
    if (Number.isNaN(target)) return { expired: true, days: 0, hours: 0, minutes: 0 }
    const diff = target - Date.now()
    if (diff <= 0) return { expired: true, days: 0, hours: 0, minutes: 0 }
    const minutes = Math.floor(diff / 60000)
    return {
      expired: false,
      days: Math.floor(minutes / (60 * 24)),
      hours: Math.floor((minutes % (60 * 24)) / 60),
      minutes: minutes % 60,
    }
  }

  const [state, setState] = useState(compute)

  useEffect(() => {
    setState(compute())
    const timer = setInterval(() => setState(compute()), 30_000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline])

  return state
}

const CommunityIdeaDetail = () => {
  const { id } = useParams<{ id: string }>()
  const { user, canParticipateCommunity } = useAuth()
  const { data, isLoading, error, refetch } = useCommunityIdea(id)
  const voteIdea = useVoteCommunityIdea(id ?? '')
  const countdown = useCountdown(data?.idee?.deadline)

  const errorMessage = error
    ? getErrorMessage(error, 'Er ging iets mis bij het laden van dit idee.')
    : null

  const voorPct = useMemo(() => (data ? voorPercentage(data.votes) : 0), [data])
  const stemmen = useMemo(() => (data ? castVotes(data.votes) : 0), [data])
  const alleStemmen = useMemo(() => (data ? totalVotes(data.votes) : 0), [data])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-paper">
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-10">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    )
  }

  if (errorMessage || !data) {
    return (
      <div className="min-h-screen bg-paper">
        <SEO
          title={`Idee niet beschikbaar - ${brand.name}`}
          description="Het community-idee kon niet worden geladen."
        />
        <div className="mx-auto max-w-2xl px-4 py-16">
          <Card className="border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40">
            <CardContent className="space-y-3 p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-medium text-amber-900 dark:text-amber-200">
                    Dit idee is op dit moment niet beschikbaar.
                  </p>
                  <p className="text-sm text-amber-800 dark:text-amber-300/90">{errorMessage}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => refetch()}>
                  Opnieuw proberen
                </Button>
                <Button size="sm" asChild>
                  <Link to="/community">Terug naar de community</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const { idee, votes, quorum, drempel_pct, comments, taak, mijn_stem } = data
  const reactieTotaal = countComments(comments)
  const deadline = deadlineInfo(idee.deadline)
  const quorumHaald = quorum > 0 && stemmen >= quorum
  const drempelGehaald = voorPct >= drempel_pct
  const stemmingGesloten = deadline.closed

  const handleVote = (keuze: CommunityVoteChoice) => {
    if (!user) return
    if (!canParticipateCommunity()) {
      toast.error(
        'Bevestig eerst je e-mailadres om te stemmen. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.',
      )
      return
    }
    voteIdea.mutate(keuze)
  }

  return (
    <div className="min-h-screen bg-paper">
      <SEO
        title={`${idee.titel} - Community - ${brand.name}`}
        description={idee.body?.slice(0, 160) || `Een idee van de ${brand.name}-community.`}
        url={`/community/idee/${idee.id}`}
      />

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
          <Link to="/community">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Terug naar de community
          </Link>
        </Button>

        {/* Titelblok */}
        <Card className="mb-6">
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-wrap items-center gap-3">
              <CommunityStatusBadge status={idee.status} />
              {stemmingGesloten && (
                <span className="text-xs text-ink3">
                  De stemming is gesloten
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {idee.titel}
            </h1>

            {idee.body && (
              <p className="whitespace-pre-wrap text-base leading-relaxed text-ink2">
                {idee.body}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink3">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-4 w-4" />
                {idee.maker || brand.name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-4 w-4" />
                Ingediend op {formatDate(idee.created_at)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {deadline.label}
              </span>
            </div>

            {!countdown.expired && (
              <div className="rounded-lg border border-rule bg-surface2 px-4 py-3 text-sm text-ink dark:border-rule dark:bg-surface2 dark:text-ink">
                <span className="font-medium">De stemming sluit over</span>{' '}
                <span className="font-semibold">
                  {countdown.days} {countdown.days === 1 ? 'dag' : 'dagen'}{' '}
                  {countdown.hours} {countdown.hours === 1 ? 'uur' : 'uur'} en {countdown.minutes}{' '}
                  minuten
                </span>
                .
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Stemmen */}
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Stemming</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Drempelvisualisatie */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">
                      {voorPct}% voor
                    </span>
                    <span className="text-ink3">
                      drempel {drempel_pct}% · quorum {quorum}
                    </span>
                  </div>
                  <div className="relative">
                    <Progress
                      value={Math.min(100, Math.max(0, voorPct))}
                      className={cn(
                        'h-3',
                        drempelGehaald ? '[&>div]:bg-emerald-600' : '[&>div]:bg-petrol',
                      )}
                    />
                    {/* Markering van de drempel */}
                    <div
                      className="pointer-events-none absolute -top-1 h-5 w-0.5 rounded bg-gray-700 dark:bg-ink3"
                      style={{ left: `${Math.min(100, Math.max(0, drempel_pct))}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink3">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className={cn(
                          'inline-block h-2 w-2 rounded-full',
                          drempelGehaald ? 'bg-groen' : 'bg-surface20',
                        )}
                      />
                      Drempel {drempelGehaald ? 'gehaald' : 'nog niet gehaald'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className={cn(
                          'inline-block h-2 w-2 rounded-full',
                          quorumHaald ? 'bg-groen' : 'bg-gray-400',
                        )}
                      />
                      Quorum {quorumHaald ? 'gehaald' : `nog ${Math.max(0, quorum - stemmen)} te gaan`}
                    </span>
                  </div>
                </div>

                <Separator />

                {/* Stemknoppen */}
                {user ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        variant={mijn_stem === 'voor' ? 'default' : 'outline'}
                        className={cn(
                          'flex-col gap-1 h-auto py-3',
                          mijn_stem === 'voor' && 'bg-emerald-600 hover:bg-emerald-700',
                        )}
                        onClick={() => handleVote('voor')}
                        disabled={voteIdea.isPending || stemmingGesloten || !canParticipateCommunity()}
                      >
                        <ThumbsUp className="h-4 w-4" />
                        <span className="text-xs font-medium">Voor ({votes.voor})</span>
                      </Button>
                      <Button
                        variant={mijn_stem === 'tegen' ? 'default' : 'outline'}
                        className={cn(
                          'flex-col gap-1 h-auto py-3',
                          mijn_stem === 'tegen' && 'bg-rose-600 hover:bg-rose-700',
                        )}
                        onClick={() => handleVote('tegen')}
                        disabled={voteIdea.isPending || stemmingGesloten || !canParticipateCommunity()}
                      >
                        <ThumbsDown className="h-4 w-4" />
                        <span className="text-xs font-medium">Tegen ({votes.tegen})</span>
                      </Button>
                      <Button
                        variant={mijn_stem === 'onthouden' ? 'default' : 'outline'}
                        className="flex-col gap-1 h-auto py-3"
                        onClick={() => handleVote('onthouden')}
                        disabled={voteIdea.isPending || stemmingGesloten || !canParticipateCommunity()}
                      >
                        <Minus className="h-4 w-4" />
                        <span className="text-xs font-medium">Onthouden ({votes.onthouden})</span>
                      </Button>
                    </div>

                    {mijn_stem && (
                      <p className="flex items-center gap-1.5 text-xs text-ink3">
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        Je hebt gestemd: {mijn_stem}. Je kunt je stem zo vaak wijzigen als je wilt.
                      </p>
                    )}

                    {!canParticipateCommunity() && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-center dark:border-amber-800 dark:bg-amber-950">
                        <p className="mb-2 text-xs text-amber-800 dark:text-amber-200">
                          Bevestig je e-mailadres om te kunnen stemmen
                        </p>
                        <Button asChild size="sm">
                          <Link to="/profiel">Bevestig je e-mailadres</Link>
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-ink2">
                    <Link to="/auth" className="font-medium text-petrol hover:text-petrol2 dark:text-petrol">
                      Log in
                    </Link>{' '}
                    om te stemmen. Eén account = één stem.
                  </p>
                )}

                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink3">
                  <span>{alleStemmen} stemmen in totaal</span>
                  <span>{stemmen} meegeteld voor het quorum</span>
                  <span>Quorum: {quorum} stemmen nodig</span>
                </div>
              </CardContent>
            </Card>

            {/* Taakblok */}
            {taak && <CommunityTaskBlock task={taak} />}

            {/* Reacties */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">
                  Reacties ({reactieTotaal})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CommunityComments ideaId={idee.id} comments={comments} />
              </CardContent>
            </Card>
          </div>

          {/* Zijbalk */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Samenvatting</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-ink3">Status</span>
                  <CommunityStatusBadge status={idee.status} />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-ink3">Drempel</span>
                  <span className="font-medium">{drempel_pct}% voor</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink3">Quorum</span>
                  <span className="font-medium">
                    {stemmen} / {quorum}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink3">Deadline</span>
                  <span className="font-medium">{formatDate(idee.deadline)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink3">Reacties</span>
                  <span className="font-medium">{reactieTotaal}</span>
                </div>
              </CardContent>
            </Card>

            <Button asChild variant="outline" className="w-full">
              <Link to="/community/hoe-het-werkt">Hoe het werkt</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CommunityIdeaDetail
