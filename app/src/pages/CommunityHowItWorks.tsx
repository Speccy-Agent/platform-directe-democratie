import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  ChevronDown,
  Lightbulb,
  Rocket,
  ShieldCheck,
  Users,
  Vote,
} from 'lucide-react'
import SEO from '@/components/SEO'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/contexts/AuthContext'
import { brand } from '@/config/branding'

const STEPS = [
  {
    icon: Lightbulb,
    title: 'Idee indienen',
    description:
      'Iedereen met een account kan een idee indienen. Je geeft een titel, een korte toelichting en een deadline mee. Het idee staat daarna meteen open voor de community.',
  },
  {
    icon: Vote,
    title: 'Community stemt',
    description:
      'Leden van de community stemmen voor, tegen of onthouden. Eén account = één stem, en je mag je stem wijzigen zolang de stemming open is.',
  },
  {
    icon: ShieldCheck,
    title: 'Drempel gehaald',
    description:
      'Een idee gaat door als er genoeg stemmen zijn (het quorum) en genoeg leden voor stemmen (de drempel). Zo blijven stemmingen zinvol.',
  },
  {
    icon: Bot,
    title: 'Agent pakt op',
    description:
      `De ${brand.name}-agent pakt een goedgekeurd idee op en zet het om in een concrete taak: een feature, een verbetering of een beleidsaanpassing in de app.`,
  },
  {
    icon: Rocket,
    title: `Live op ${brand.name}`,
    description:
      `Als de taak klaar is, staat het idee live in ${brand.name}. De community kan de voortgang volgen en feedback geven.`,
  },
]

const COMMUNITY_DECIDES = [
  'Welke ideeën er op de agenda komen',
  'Of een idee genoeg steun krijgt om door te gaan',
  'Welke varianten en prioriteiten jullie belangrijk vinden',
  'Of de community tevreden is over de uitvoering',
]

const COMOTIE_DECIDES = [
  'Hoe en wanneer een idee technisch wordt omgezet',
  'Of een idee binnen de wet- en regelgeving past',
  'Dat de stemming en de uitkomsten eerlijk en controleerbaar zijn',
  'Dat niemand wordt buitengesloten en de neutraliteit bewaakt blijft',
]

const FAQ = [
  {
    question: 'Kan ik mijn idee terugtrekken?',
    answer:
      'Ja. Zolang de stemming nog open is, kun je je idee terugtrekken. Daarna blijft het idee met de uitgebrachte stemmen zichtbaar, zodat de discussie transparant blijft.',
  },
  {
    question: 'Wat gebeurt er als de agent het niet eens is met de community?',
    answer:
      `De community bepaalt de richting, maar de ${brand.name}-agent moet binnen de grenzen van wetgeving en techniek kunnen handelen. Kan een idee daar niet mee, dan legt de agent open uit waarom er een alternatieve oplossing nodig is. Dat gesprek loopt gewoon in de reacties door.`,
  },
  {
    question: 'Hoe lang duurt een stemming?',
    answer:
      'Dat bepaal je zelf bij het indienen: standaard is dat de stemming 14 dagen loopt. Een idee blijft open tot de deadline bereikt is, of tot er genoeg stemmen zijn om de uitslag vast te stellen.',
  },
  {
    question: 'Kan ik meerdere stemmen uitbrengen?',
    answer:
      'Nee. Eén account = één stem per idee. Je kunt je stem tijdens de stemming wel wijzigen of intrekken. Daarmee voorkomen we dat één persoon de uitkomst bepaalt.',
  },
]

const CommunityHowItWorks = () => {
  const { user } = useAuth()
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  return (
    <div className="min-h-screen bg-paper">
      <SEO
        title={`Hoe het werkt - Community - ${brand.name}`}
        description={`Zo werkt de community-ownership van ${brand.name}: idee indienen, stemmen, drempel, agent en live implementatie.`}
        keywords={`community-owned, DAO, stemmen, ${brand.name}, hoe het werkt`}
        url="/community/hoe-het-werkt"
      />

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Introductie */}
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-surface2 px-3 py-1 text-xs font-medium text-petrol dark:bg-surface2 dark:text-petrol">
            <Users className="h-3.5 w-3.5" />
            Community-owned
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {brand.name} hoort bij de mensen die het gebruiken
          </h1>
          <p className="text-lg leading-relaxed text-ink2">
            {brand.name} wordt niet door één bedrijf of bestuurder bestuurd, maar door de mensen die het
            gebruiken. De community bepaalt welke kant het op gaat, de {brand.name}-agent bouwt het, en
            iedereen kan zien hoe het werkt.
          </p>
        </section>

        {/* Vijf stappen */}
        <section className="mt-10 space-y-4">
          <h2 className="text-2xl font-semibold text-ink">Hoe het werkt</h2>
          <div className="space-y-3">
            {STEPS.map((step, index) => (
              <Card key={step.title}>
                <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-petrol-fill text-white">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-semibold text-ink">
                      <span className="mr-2 text-sm font-normal text-ink3">
                        Stap {index + 1}
                      </span>
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-ink2">
                      {step.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Waarom */}
        <section className="mt-12 space-y-4">
          <h2 className="text-2xl font-semibold text-ink">
            Waarom de community eigenaar is
          </h2>
          <p className="leading-relaxed text-ink2">
            De meeste platforms worden bestuurd door een bedrijf dat beslist wat wel en niet komt.
            Dat betekent dat jij als gebruiker altijd afhankelijk bent van één partij. Bij {brand.name}
            ligt dat anders: de agenda komt uit de community, en de uitkomsten van iedere stemming
            staan open en controleerbaar vast.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <MiniCard title="Open en transparant" text="Elke stemming, elke reactie en elke status is zichtbaar voor iedereen." />
            <MiniCard title="Eén account, één stem" text="Zwaar punten wegen niet zwaarder dan lichte punten." />
            <MiniCard title="Neutrale uitvoering" text={`${brand.name} waakt over de neutraliteit van de implementatie.`} />
          </div>
        </section>

        {/* Wat wie beslist */}
        <section className="mt-12 space-y-4">
          <h2 className="text-2xl font-semibold text-ink">
            Wat de community beslist, wat {brand.name} beslist
          </h2>
          <p className="leading-relaxed text-ink2">
            We doen eerlijk werk: de community bepaalt de richting, {brand.name} beslist over de
            doorvoering en houdt de neutraliteit in de gaten. Zo staat het:
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="border-rule dark:border-rule">
              <CardContent className="space-y-3 p-5">
                <h3 className="flex items-center gap-2 font-semibold text-ink">
                  <Users className="h-4 w-4 text-petrol dark:text-petrol" />
                  De community beslist
                </h3>
                <ul className="space-y-2 text-sm text-ink2">
                  {COMMUNITY_DECIDES.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-surface20" />
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card className="border-gray-200 dark:border-rule">
              <CardContent className="space-y-3 p-5">
                <h3 className="flex items-center gap-2 font-semibold text-ink">
                  <ShieldCheck className="h-4 w-4 text-ink3" />
                  {brand.name} beslist
                </h3>
                <ul className="space-y-2 text-sm text-ink2">
                  {COMOTIE_DECIDES.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gray-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Jouw stem telt */}
        <section className="mt-12 space-y-4">
          <h2 className="text-2xl font-semibold text-ink">Jouw stem telt</h2>
          <p className="leading-relaxed text-ink2">
            Eén account = één stem, per idee. Dat is het hele verhaal: er is geen VIP-lijst, geen
            gewogen stem en geen verborgen stemknop.
          </p>
          <Card>
            <CardContent className="space-y-3 p-5 text-sm leading-relaxed text-ink2">
              <p className="font-medium text-ink">Wat er met je gegevens gebeurt</p>
              <p>
                We bewaren alleen wat nodig is om te stemmen: je account-id en je stem. Bij het
                tonen van je reactie gebruiken we je pseudoniem of je Community-weergavenaam, niet
                je e-mailadres of andere persoonsgegevens. Je e-mailadres en profielgegevens blijven
                binnen je eigen profiel en worden niet met je stemmen of reacties meegestuurd.
              </p>
              <Separator />
              <p>
                Wil je liever anoniem reageren, dan kan dat: kies in je profiel voor een pseudoniem.
                Bij het verwijderen van je account worden je stemmen en reacties verwijderd, tenzij ze
                al onderdeel zijn van een afgeronde stemming die openbaar is.
              </p>
            </CardContent>
          </Card>
        </section>

        {/* FAQ */}
        <section className="mt-12 space-y-4">
          <h2 className="text-2xl font-semibold text-ink">Veelgestelde vragen</h2>
          <div className="space-y-2">
            {FAQ.map((item, index) => {
              const isOpen = openFaq === index
              return (
                <Card key={item.question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-4 p-5 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="font-medium text-ink">{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <CardContent className="border-t border-border pt-4 text-sm leading-relaxed text-ink2">
                      {item.answer}
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        </section>

        {/* CTA */}
        <section className="mt-12 rounded-xl bg-petrol-fill px-6 py-10 text-center">
          <h2 className="text-2xl font-semibold text-white">Zet jouw idee op de agenda</h2>
          <p className="mx-auto mt-2 max-w-xl text-white/85">
            Je hoeft geen bestuurder te zijn om mee te doen. Indien kan iedereen, en de community
            beslist.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-white text-petrol-fill hover:bg-surface2">
              <Link to={user ? '/community/nieuw' : '/auth'}>
                <Lightbulb className="mr-2 h-4 w-4" />
                Idee indienen
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              <Link to="/community">
                Bekijk de ideeën
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}

interface MiniCardProps {
  title: string
  text: string
}

const MiniCard = ({ title, text }: MiniCardProps) => (
  <Card>
    <CardContent className="space-y-1.5 p-4">
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="text-sm text-ink2">{text}</p>
    </CardContent>
  </Card>
)

export default CommunityHowItWorks
