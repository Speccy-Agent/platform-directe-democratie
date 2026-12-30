import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, Lightbulb, Users, ArrowRight, Info, GitBranch } from 'lucide-react'
import SEO from '@/components/SEO'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import CommunityIdeaCard from '@/components/community/CommunityIdeaCard'
import { PolderStatCell, PolderStatStrip } from '@/components/polder/Polder'
import { useAuth } from '@/contexts/AuthContext'
import { useCommunityIdeas, useCommunityStats } from '@/hooks/useCommunityIdeas'
import { getErrorMessage } from '@/lib/apiError'
import { STATUS_LABELS } from '@/lib/communityFormat'
import {
  CommunityIdeaSort,
  CommunityIdeaStatus,
} from '@/types/community'
import { cn } from '@/lib/utils'
import { brand } from '@/config/branding'

interface FilterTab {
  label: string
  status?: CommunityIdeaStatus
}

const FILTER_TABS: FilterTab[] = [
  { label: 'Open', status: 'open' },
  { label: 'Afgestemd', status: 'afgewezen' },
  { label: 'Gesloten', status: 'gesloten' },
  { label: 'Doorgangen', status: 'doorgangen' },
  { label: 'Geïmplementeerd', status: 'geimplementeerd' },
  { label: 'Alle' },
]

const Community = () => {
  const { user } = useAuth()
  const [activeStatus, setActiveStatus] = useState<CommunityIdeaStatus | undefined>('open')
  const [sort, setSort] = useState<CommunityIdeaSort>('nieuwste')

  const filters = useMemo(
    () => ({ status: activeStatus, sort, limit: 50, offset: 0 }),
    [activeStatus, sort],
  )

  const { data: ideas, isLoading, error, refetch } = useCommunityIdeas(filters)
  const { data: stats } = useCommunityStats()

  const errorMessage = error ? getErrorMessage(error, 'Er ging iets mis bij het laden van de community.') : null

  return (
    <div className="min-h-screen bg-paper">
      <SEO
        title={`Community - ${brand.name}`}
        description={`De community van ${brand.name} beslist mee over de richting van het platform. Indien een idee, stem en volg de voortgang.`}
        keywords={`community, DAO, idee indienen, stemmen, ${brand.name}, participatie`}
        url="/community"
      />

      {/* Intro */}
      <section className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-[1240px] px-6 py-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-surface2 px-3 py-1 text-xs font-semibold text-petrol">
                <Users className="h-3.5 w-3.5" />
                Community-owned
              </div>
              <h1 className="font-display text-[40px] font-bold leading-[1.1] tracking-[-0.025em] text-ink">
                De community bepaalt de richting
              </h1>
              <p className="text-[16px] leading-relaxed text-ink2">
                {brand.name} wordt niet door één bedrijf of bestuurder bestuurd, maar door de mensen die
                het gebruiken. Ideeën komen uit de community, de community stemt erover, en de
                {brand.name}-agent zet de ideeën die steun krijgen daadwerkelijk om in de app.
              </p>
              <p className="text-sm text-ink3">
                Eén account = één stem. Iedereen kan een idee indienen, reageren en stemmen.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2">
              <Button
                asChild
                size="lg"
                className="rounded-full bg-petrol-fill px-6 font-semibold text-white hover:bg-petrol-fill-hover"
              >
                <Link to={user ? '/community/nieuw' : '/auth'}>
                  <Lightbulb className="mr-2 h-4 w-4" />
                  Idee indienen
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                size="lg"
                className="rounded-full border border-rule bg-surface px-6 font-semibold text-ink hover:border-petrol hover:text-petrol"
              >
                <Link to="/community/hoe-het-werkt">
                  Hoe het werkt
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              {!user && (
                <p className="text-xs text-ink3">
                  Je moet ingelogd zijn om een idee in te dienen.
                </p>
              )}
            </div>
          </div>

          {stats && (stats.totaal_ideeen > 0 || stats.totaal_stemmen > 0) && (
            <PolderStatStrip className="mt-8">
              <PolderStatCell value={stats.totaal_ideeen} label="ideeën" />
              <PolderStatCell value={stats.totaal_stemmen} label="uitgebrachte stemmen" />
              <PolderStatCell value={stats.per_status?.open ?? 0} label="open" />
              <PolderStatCell
                value={stats.per_status?.geimplementeerd ?? 0}
                label={`live op ${brand.name}`}
              />
            </PolderStatStrip>
          )}
        </div>
      </section>

      {/* Filters */}
      <section className="mx-auto max-w-[1240px] px-6 py-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {FILTER_TABS.map((tab) => {
              const isActive = tab.status === activeStatus
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => setActiveStatus(tab.status)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'border-petrol bg-petrol-fill text-white'
                      : 'border-rule bg-surface text-ink2 hover:border-petrol hover:text-petrol',
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-ink3">Sorteer</span>
            <Select value={sort} onValueChange={(value) => setSort(value as CommunityIdeaSort)}>
              <SelectTrigger className="h-9 w-[170px] rounded-full border-rule">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nieuwste">Nieuwste eerst</SelectItem>
                <SelectItem value="stemmen">Meeste stemmen</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading && (
          <div className="space-y-4">
            {[0, 1, 2].map((index) => (
              <Card key={index}>
                <CardContent className="space-y-3 p-5">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-2 w-full" />
                  <Skeleton className="h-3 w-1/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!isLoading && errorMessage && (
          <Card className="border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40">
            <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-medium text-amber-900 dark:text-amber-200">
                    De community is op dit moment niet bereikbaar.
                  </p>
                  <p className="text-sm text-amber-800 dark:text-amber-300/90">{errorMessage}</p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Opnieuw proberen
              </Button>
            </CardContent>
          </Card>
        )}

        {!isLoading && !errorMessage && ideas && ideas.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <Info className="h-8 w-8 text-ink3" />
              <div>
                <p className="font-medium text-ink">
                  Nog geen ideeën in deze categorie
                </p>
                <p className="mt-1 text-sm text-ink2">
                  {activeStatus
                    ? `Er zijn nu geen ideeën met de status "${STATUS_LABELS[activeStatus]}".`
                    : 'Er zijn nog geen ideeën ingediend.'}{' '}
                  Start de eerste stemming!
                </p>
              </div>
              <Button asChild>
                <Link to={user ? '/community/nieuw' : '/auth'}>
                  <Lightbulb className="mr-2 h-4 w-4" />
                  Idee indienen
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {!isLoading && !errorMessage && ideas && ideas.length > 0 && (
          <div className="space-y-4">
            {ideas.map((idea) => (
              <CommunityIdeaCard key={idea.id} idea={idea} />
            ))}
          </div>
        )}
      </section>

      {/* Uitleg: forken in een minuut */}
      <section className="mx-auto max-w-[1240px] px-6 pb-2">
        <div className="rounded-2xl border border-rule bg-surface p-6">
          <h2 className="font-display text-xl font-bold text-ink">Forken in één minuut</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink2">
            Wat forken is, en hoe je je eigen versie begint.
          </p>
          <div className="mt-4 overflow-hidden rounded-[18px] border border-rule bg-ink">
            <video
              className="aspect-video w-full"
              controls
              playsInline
              preload="metadata"
              poster="/media/comotie-fork-poster.jpg"
            >
              <source src="/media/comotie-fork.mp4" type="video/mp4" />
              Je browser kan deze video niet afspelen.
            </video>
          </div>
        </div>
      </section>

      {/* Open code: forken */}
      <section className="mx-auto max-w-[1240px] px-6 pb-14">
        <div className="rounded-2xl border border-rule bg-surface p-6">
          <div className="flex items-start gap-4">
            <div className="mt-0.5 shrink-0 rounded-full bg-surface2 p-2 text-petrol">
              <GitBranch className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-ink">
                De code is open: je kunt {brand.name} forken
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink2">
                De code, het schema en de documentatie staan op GitHub. Het gaat om de basisversie:
                de allereerste werkende versie van {brand.name}, versie 1 van het
                directe-democratieplatform. Vanaf dit punt worden de beslissingen genomen door de
                eigenaar of door de community.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink2">
                Wil je meteen forken, dan heb je die basisversie al. Wil je een recentere versie van
                de code, met de beslissingen die sindsdien genomen zijn erin verwerkt? Stuur dan een
                mail naar{' '}
                <a className="text-petrol underline" href="mailto:info@comotie.nl">
                  info@comotie.nl
                </a>
                .
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink2">
                Ben je het niet eens met een besluit van de community, of met de koers die de
                eigenaar in deze beginfase vaart? Dan hoef je geen toestemming te vragen. Je begint
                je eigen versie, met je eigen regels en je eigen community. Niemand houdt je tegen.
              </p>
              <ul className="mt-3 space-y-1 text-sm text-ink2">
                <li>
                  &middot; De repo en de README:{' '}
                  <a
                    className="text-petrol underline"
                    href="https://github.com/Speccy-Agent/platform-directe-democratie"
                    target="_blank"
                    rel="noreferrer"
                  >
                    github.com/Speccy-Agent/platform-directe-democratie
                  </a>
                </li>
                <li>
                  &middot; Starten in twee stappen: <code>cp .env.example api/.env</code>, dan{' '}
                  <code>node api/src/server.js</code>.
                </li>
                <li>
                  &middot; Eigen moties: <code>docs/DATA.md</code> beschrijft het datacontract en het
                  importscript.
                </li>
                <li>
                  &middot; Licentie: AGPL-3.0. Gebruiken, aanpassen en zelf hosten mag; host je het
                  publiek, dan publiceer je je wijzigingen.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

export default Community
