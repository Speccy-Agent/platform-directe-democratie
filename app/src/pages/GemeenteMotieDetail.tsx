import React, { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import SEO from '@/components/SEO'
import { useGemeenteMotie, raadsstemming } from '@/hooks/useGemeenteMotie'
import { useGemeenteArchief } from '@/hooks/useGemeenteArchief'
import MotieVotingSection from '@/components/MotieVotingSection'
import MotieDiscussionSection from '@/components/MotieDiscussionSection'
import MotionDetailLayout from '@/components/MotionDetailLayout'
import MotionText, { naarMarkdown } from '@/components/MotionText'
import CommentRenderer from '@/components/CommentRenderer'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Calendar, FileText, MapPin, Paperclip, Scale, User, Brain, RefreshCw } from 'lucide-react'
import { motieCategorie, normaliseMotionType, policyFieldColor } from '@/constants/policyFields'
import { motionTypeLabel } from '@/constants/motionFilters'
import {
  afkappenOpWoordgrens,
  eersteBurgerAlinea,
  isZelfdeTekst,
  kiesBeschrijvingsbron,
  MAX_TEKEN_DESCRIPTION,
  MAX_TEKEN_STRUCTURED,
} from '@/lib/utils'
import { useSimplifyGemeenteMotie } from '@/hooks/useSimplifyGemeenteMotie'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { brand } from '@/config/branding'

/**
 * Detailpagina van één motie uit het gemeentelijke archief.
 *
 * De opmaak is dezelfde als die van een platformmotie: dezelfde kop in de
 * kleur van de categorie, dezelfde kaart met de tekst, hetzelfde stemmenpaneel
 * en dezelfde discussie. Alleen de kleur volgt de categorie van de motie.
 */
const GemeenteMotieDetail = () => {
  const { gemeente: slugParam, notubizId } = useParams<{
    gemeente: string
    notubizId: string
  }>()
  const slug = (slugParam || '').toLowerCase()
  const id = (notubizId || '').trim()

  const { data: motie, isLoading, error } = useGemeenteMotie(slug, id)
  const { data: archief = [] } = useGemeenteArchief()
  const gemeente = archief.find((g) => g.slug === slug)
  const titel = gemeente?.name || slug

  const [activeTab, setActiveTab] = useState('officieel')
  const simplify = useSimplifyGemeenteMotie()
  // De tekst die zojuist op de knop is gegenereerd; daarna haalt de hook
  // de opgeslagen versie op.
  const [verseBurgerTekst, setVerseBurgerTekst] = useState('')
  const burgerTekst = verseBurgerTekst || motie?.simpleDescription || ''

  if (isLoading) {
    return (
      <div className="min-h-screen bg-paper p-4">
        <div className="max-w-4xl mx-auto space-y-3 py-12">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded bg-gray-200 dark:bg-surface2 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (error || !motie) {
    return (
      <div className="min-h-screen bg-paper p-4">
        <div className="max-w-4xl mx-auto text-center py-12">
          <p className="text-ink2 mb-4">
            Deze motie is niet gevonden.
          </p>
          <Link
            to={`/${slug}/moties`}
            className="inline-block rounded bg-petrol-fill px-4 py-2 text-white hover:bg-petrol-fill-hover"
          >
            Terug naar de moties van {titel}
          </Link>
        </div>
      </div>
    )
  }

  const stemming = raadsstemming(motie)
  const heeftRaadsstemming = stemming.totaal > 0
  const platform = motie.platform
  // De kleur van de kop volgt de categorie van de motie: het canonieke
  // beleidsveld als dat bekend is, anders het type motie.
  const categorie = motieCategorie({
    beleidsveld: motie.beleidsveldCanoniek || motie.beleidsveld,
    motionType: motie.motion_type,
  })
  const beleidsveldNaam = motie.beleidsveldCanoniek || ''
  const policyColor = beleidsveldNaam
    ? policyFieldColor(beleidsveldNaam)
    : categorie.kleur

  const toelichting = motie.toelichting || ''
  // Sommige gemeenten zetten de volledige belofte ("Wethouder X zegt toe
  // in de brief aan ...") zowel in de titel als in de toelichting. Die
  // tekst tonen we niet twee keer.
  const toelichtingIsTitel = isZelfdeTekst(toelichting, motie.title)
  const platformKorteSamenvatting = platform?.short_description || ''
  // De eerste alinea van de burger-versie. Bij ruim 51.000 moties is de
  // toelichting leeg en bestaat er geen platformversie; zonder deze
  // alinea zou de hero geen lead-tekst hebben.
  const burgerAlinea = eersteBurgerAlinea(motie.simpleDescription)

  // De lead-tekst onder de titel in de hero. Nooit dezelfde tekst als de
  // titel zelf.
  const omschrijvingKandidaat = toelichtingIsTitel
    ? platformKorteSamenvatting || burgerAlinea
    : toelichting || platformKorteSamenvatting || burgerAlinea
  const omschrijving = isZelfdeTekst(omschrijvingKandidaat, motie.title)
    ? ''
    : omschrijvingKandidaat

  const platformSamenvatting =
    platform?.simplified_description || platform?.full_description || ''
  // Ook de platformsamenvatting kan woordelijk dezelfde tekst zijn als de
  // titel of als de toelichting; die tonen we dan ook niet dubbel.
  const platformSamenvattingIsTitel = isZelfdeTekst(
    platformSamenvatting,
    motie.title,
  )
  const platformSamenvattingIsToelichting = isZelfdeTekst(
    platformSamenvatting,
    toelichting,
  )
  const platformSamenvattingIsOmschrijving = isZelfdeTekst(
    platformSamenvatting,
    omschrijving,
  )

  // De bron van de description: de toelichting, anders de eerste alinea
  // van de burger-versie, anders de documenttekst. Bij ruim 51.000
  // moties is de toelichting leeg en begint de documenttekst met
  // OCR-rommel; de burger-versie is dan de enige leesbare samenvatting.
  //
  // De server (api/src/seo.js, archiefMetadata) kiest op precies dezelfde
  // manier en kappt op dezelfde manier af. Dat is geen netheid maar een
  // eis: anders wisselt de description tussen het server-antwoord en de
  // Helmet-tag na de hydratatie.
  const beschrijvingsbron = kiesBeschrijvingsbron({
    toelichting: motie.toelichting,
    titel: motie.title,
    burgerVersie: motie.simpleDescription,
    documentTekst: motie.documentText,
  })

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'GovernmentService',
    name: motie.title,
    description:
      afkappenOpWoordgrens(beschrijvingsbron, MAX_TEKEN_STRUCTURED) ||
      `Motie van gemeente ${titel}`,
    url: `${brand.publicUrl}/${slug}/moties/${motie.notubiz_id}`,
    provider: {
      '@type': 'GovernmentOrganization',
      name: `Gemeente ${titel}`,
      url: `${brand.publicUrl}/${slug}/moties`,
    },
    datePublished: (motie.motion_date || '').slice(0, 10) || undefined,
    ...(heeftRaadsstemming
      ? {
          additionalProperty: [
            {
              '@type': 'PropertyValue',
              name: 'stemmen voor',
              value: stemming.voor,
            },
            {
              '@type': 'PropertyValue',
              name: 'stemmen tegen',
              value: stemming.tegen,
            },
            {
              '@type': 'PropertyValue',
              name: 'onthouden',
              value: stemming.onthouden,
            },
          ],
        }
      : {}),
  }

  const metadata: Array<{ label: string; waarde: string }> = [
    { label: 'Gemeente', waarde: titel },
    { label: 'Type', waarde: motionTypeLabel(motie.motion_type) },
    { label: 'Status', waarde: motie.status },
    { label: 'Datum', waarde: (motie.motion_date || '').slice(0, 10) },
    { label: 'Nummer', waarde: motie.nummer },
    { label: 'Indiener', waarde: motie.indiener },
    { label: 'Medeondertekenaars', waarde: motie.medeondertekenaars },
    { label: 'Portefeuillehouder', waarde: motie.portefeuillehouder },
    { label: 'Partij', waarde: motie.partij },
    { label: 'Commissie', waarde: motie.commissie },
    { label: 'Beleidsveld', waarde: beleidsveldNaam || motie.beleidsveld },
    { label: 'Bron', waarde: motie.bron },
    { label: 'Raadsvergadering', waarde: motie.raadsvergaderingsdatum || '' },
  ].filter((m) => m.waarde)

  const badges = (
    <>
      <Badge variant="outline" className="text-sm bg-white/15 text-white border-white/30">
        {categorie.naam}
      </Badge>
      {motie.motion_type &&
        normaliseMotionType(categorie.naam) !== normaliseMotionType(motie.motion_type) && (
        <Badge variant="outline" className="text-sm bg-white/15 text-white border-white/30">
          {motionTypeLabel(motie.motion_type)}
        </Badge>
      )}
      {motie.status && (
        <Badge className="text-sm bg-white/20 text-white hover:bg-white/20">
          {motie.status}
        </Badge>
      )}
      {motie.nummer && (
        <Badge variant="outline" className="text-sm bg-white/15 text-white border-white/30">
          nr. {motie.nummer}
        </Badge>
      )}
      {platform && (
        <Badge className="text-sm bg-groen/90 text-white hover:bg-groen/90">
          Ook op {brand.name}
        </Badge>
      )}
    </>
  )

  const meta = [
    { icon: <MapPin className="w-4 h-4" />, text: titel },
    ...(motie.indiener ? [{ icon: <User className="w-4 h-4" />, text: motie.indiener }] : []),
    ...(motie.motion_date
      ? [{ icon: <Calendar className="w-4 h-4" />, text: motie.motion_date.slice(0, 10) }]
      : []),
  ]

  // In het tabblad staat de toelichting, tenzij die gelijk is aan de titel:
  // dan tonen we in plaats daarvan een korte regel. De platformsamenvatting
  // komt erboven, maar alleen als die nog niet ergens anders staat.
  const toelichtingInTabblad = toelichtingIsTitel ? '' : toelichting
  const samenvattingInTabblad =
    platformSamenvatting &&
    !platformSamenvattingIsTitel &&
    !platformSamenvattingIsToelichting &&
    !platformSamenvattingIsOmschrijving
      ? platformSamenvatting
      : ''
  // Blijft er niets over, dan verdwijnt het tabblad.
  const heeftToelichting = Boolean(toelichtingInTabblad || samenvattingInTabblad)

  // Waarom er (nog) geen volledige tekst is. De status komt uit de
  // extractie: 'niet-beschikbaar' betekent dat het stuk geen PDF is of
  // niet zonder aanmelding opent.
  const status = motie.documentTextStatus
  const tekstOntbreekt = !motie.documentText
    ? status === 'niet-beschikbaar'
      ? 'Dit stuk is geen leesbaar tekstbestand (bijvoorbeeld een audio-opname) '
        + 'of alleen te bekijken na aanmelding. Bekijk het stuk zelf via de bijlage.'
      : status === 'leeg'
        ? 'Het document van dit stuk bevat geen leesbare tekst. Bekijk het stuk '
          + 'zelf via de bijlage.'
        : motie.main_document_url
          ? 'De volledige tekst van dit stuk wordt nog opgehaald uit het document. '
            + 'Bekijk ondertussen het stuk zelf via de bijlage.'
          : 'Er is geen documentstuk aan deze motie gekoppeld. De motie is wel '
            + 'beschikbaar via de gegevens en de toelichting.'
    : ''

  return (
    <>
      <SEO
        title={`${motie.title} | Moties ${titel}`}
        description={
          afkappenOpWoordgrens(beschrijvingsbron, MAX_TEKEN_DESCRIPTION) ||
          `Motie ${motie.nummer || ''} van gemeente ${titel}. Bekijk de volledige tekst en stemming.`
        }
        url={`/${slug}/moties/${motie.notubiz_id}`}
        structuredData={structuredData}
      />

      <MotionDetailLayout
        title={motie.title || '(zonder titel)'}
        description={omschrijving}
        policyColor={policyColor}
        backTo={`/${slug}/moties`}
        backLabel={`Alle moties van ${titel}`}
        badges={badges}
        meta={meta}
        aside={
          <>
            {heeftRaadsstemming && (
              <Card
                className="mb-4 bg-card dark:bg-card"
                style={{
                  borderLeft: `4px solid ${policyColor}`,
                  borderTopLeftRadius: '0.5rem',
                  borderBottomLeftRadius: '0.5rem',
                }}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Scale className="h-4 w-4" />
                    Raadsstemming
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="w-full bg-gray-200 dark:bg-surface2 rounded-full h-2 overflow-hidden">
                    <div className="h-full flex">
                      <div
                        className="bg-green-500 transition-all duration-300"
                        style={{
                          width: `${stemming.totaal > 0 ? (stemming.voor / stemming.totaal) * 100 : 0}%`,
                          minWidth: stemming.voor > 0 ? '2px' : '0px',
                        }}
                      />
                      <div
                        className="bg-red-500 transition-all duration-300"
                        style={{
                          width: `${stemming.totaal > 0 ? (stemming.tegen / stemming.totaal) * 100 : 0}%`,
                          minWidth: stemming.tegen > 0 ? '2px' : '0px',
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-green-600 font-medium">
                      Voor: {stemming.voor}
                    </span>
                    <span className="text-red-600 font-medium">
                      Tegen: {stemming.tegen}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {stemming.totaal} stemmen
                    {stemming.onthouden > 0 && `, ${stemming.onthouden} onthouden`}
                  </p>
                </CardContent>
              </Card>
            )}

            <MotieVotingSection
              motionId={motie.notubiz_id}
              votingEnabled={true}
              policyColor={policyColor}
            />
          </>
        }
        discussion={
          <MotieDiscussionSection
            motionId={motie.notubiz_id}
            categoryColor={policyColor}
          />
        }
      >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList
            className={`grid w-full ${heeftToelichting ? 'grid-cols-4' : 'grid-cols-3'}`}
          >
            <TabsTrigger value="officieel">Officiële Tekst</TabsTrigger>
            {heeftToelichting && <TabsTrigger value="toelichting">Toelichting</TabsTrigger>}
            <TabsTrigger value="burger" className="flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Burger-Vriendelijke Versie
            </TabsTrigger>
            <TabsTrigger value="gegevens">Gegevens</TabsTrigger>
          </TabsList>

          <TabsContent value="officieel" className="mt-4">
            {motie.documentText ? (
              <div className="text-ink2 text-sm">
                <MotionText content={naarMarkdown(motie.documentText)} />
              </div>
            ) : (
              <div className="rounded border border-amber-200 dark:bg-amber-950/30 p-4">
                <p className="text-sm text-amber-800 dark:text-amber-200">
                  {tekstOntbreekt}
                </p>
              </div>
            )}
          </TabsContent>

          {heeftToelichting && (
            <TabsContent value="toelichting" className="mt-4">
              <div className="space-y-4 text-ink2 text-sm">
                {toelichtingIsTitel && (
                  <p className="text-muted-foreground">
                    De toelichting bij deze motie is gelijk aan de titel.
                  </p>
                )}
                {toelichtingInTabblad && (
                  <p className="whitespace-pre-wrap leading-relaxed">{toelichtingInTabblad}</p>
                )}
                {samenvattingInTabblad && (
                  <CommentRenderer content={samenvattingInTabblad} />
                )}
              </div>
            </TabsContent>
          )}

          <TabsContent value="burger" className="mt-4">
            {burgerTekst ? (
              <div>
                <div className="text-ink2 text-sm">
                  <MotionText content={naarMarkdown(burgerTekst)} />
                </div>
                <p className="mt-4 pt-4 border-t text-xs text-muted-foreground">
                  Deze tekst is automatisch gegenereerd door AI om de motie
                  begrijpelijker te maken.
                </p>
              </div>
            ) : (
              <div className="p-6 border rounded-lg bg-muted/50 text-center">
                <Brain className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                <h3 className="font-medium mb-2">Burger-vriendelijke versie</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {motie.documentText || motie.toelichting
                    ? 'Laat AI deze motie omzetten naar eenvoudige, begrijpelijke taal'
                    : 'Er is nog geen tekst van deze motie beschikbaar om te vereenvoudigen.'}
                </p>
                <Button
                  onClick={async () => {
                    try {
                      const tekst = await simplify.mutateAsync({
                        notubizId: motie.notubiz_id,
                        gemeenteSlug: slug,
                      })
                      setVerseBurgerTekst(tekst)
                      toast.success('Burger-vriendelijke versie gegenereerd!')
                    } catch (fout) {
                      toast.error(
                        fout instanceof Error
                          ? fout.message
                          : 'Kon de tekst niet vereenvoudigen.'
                      )
                    }
                  }}
                  disabled={simplify.isPending || !(motie.documentText || motie.toelichting)}
                  className="flex items-center gap-2"
                >
                  {simplify.isPending ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Brain className="h-4 w-4" />
                  )}
                  {simplify.isPending
                    ? 'Aan het vereenvoudigen...'
                    : 'Tekst vereenvoudigen'}
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="gegevens" className="mt-4">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {metadata.map((m) => (
                <div key={m.label} className="flex gap-2 text-sm">
                  <dt className="text-ink3 shrink-0 w-36">
                    {m.label}
                  </dt>
                  <dd className="text-ink break-words">
                    {m.waarde}
                  </dd>
                </div>
              ))}
            </dl>
          </TabsContent>
        </Tabs>

        <hr className="border-gray-200 dark:border-rule" />

        {(motie.main_document_url || motie.answer_document_url || motie.status_bron) && (
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink mb-2">
              <Paperclip className="h-4 w-4" />
              Bijlagen
            </h2>
            <ul className="space-y-2">
              {motie.main_document_url && (
                <li>
                  <a
                    href={motie.main_document_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-petrol hover:underline"
                  >
                    <FileText className="h-4 w-4" />
                    {motie.main_document_name || 'Motie (PDF)'}
                  </a>
                </li>
              )}
              {motie.answer_document_url && (
                <li>
                  <a
                    href={motie.answer_document_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-petrol hover:underline"
                  >
                    <FileText className="h-4 w-4" />
                    Reactie college (PDF)
                  </a>
                </li>
              )}
              {motie.status_bron && (
                <li>
                  <a
                    href={motie.status_bron}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-petrol hover:underline"
                  >
                    <FileText className="h-4 w-4" />
                    Statusbewijs raad (besluit)
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
      </MotionDetailLayout>
    </>
  )
}

export default GemeenteMotieDetail
