import React, { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import SEO from '@/components/SEO'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/integrations/comotie-api/client'
import MotieDiscussionSection from '@/components/MotieDiscussionSection'
import MotieAttachments from '@/components/MotieAttachments'
import MotieVotingSection from '@/components/MotieVotingSection'
import MotieTakeupSection from '@/components/MotieTakeupSection'
import MotionDetailLayout from '@/components/MotionDetailLayout'
import MotionText, { naarMarkdown } from '@/components/MotionText'
import { Motion } from '@/lib/supabase'
import { BurgerinitiatiefSigningSection } from '@/components/BurgerinitiatiefSigningSection'
import { MapPin, User, Calendar, Brain, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSimplifyMotion } from '@/hooks/useSimplifyMotion'
import { policyFieldColor } from '@/constants/policyFields'
import { brand } from '@/config/branding'
import {
  afkappenOpWoordgrens,
  platformBeschrijving,
  MAX_TEKEN_DESCRIPTION,
  MAX_TEKEN_STRUCTURED,
  motieDatum,
} from '@/lib/utils'

const MotieDetail = () => {
  const { loading } = useAuth()
  const { identifier } = useParams<{ identifier: string }>()
  const [motion, setMotion] = useState<Motion | null>(null)
  const [motionLoading, setMotionLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("original")

  const { simplifyMotion, loading: simplifyLoading, simplifiedText, clearSimplifiedText } = useSimplifyMotion()

  useEffect(() => {
    const fetchMotion = async () => {
      if (!identifier) {
        setMotionLoading(false)
        return
      }

      setMotionLoading(true)
      try {
        let data = null

        const { data: slugData, error: slugError } = await supabase
          .from('motions')
          .select('*')
          .eq('slug', identifier)
          .maybeSingle()

        if (slugData && !slugError) {
          data = slugData
        } else {
          const { data: idData, error: idError } = await supabase
            .from('motions')
            .select('*')
            .eq('id', identifier)
            .maybeSingle()

          if (idData && !idError) {
            data = idData
          }
        }

        if (data) {
          setMotion(data as Motion)
        } else {
          setMotion(null)
        }
      } catch (error) {
        console.error('Error fetching motion:', error)
        setMotion(null)
      } finally {
        setMotionLoading(false)
      }
    }

    fetchMotion()
  }, [identifier])

  if (loading || motionLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <SEO
          title={`Motie wordt geladen... | ${brand.name}`}
          description="Motie details worden geladen"
        />
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-petrol"></div>
      </div>
    )
  }

  if (!motion) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <SEO
          title={`Motie niet gevonden | ${brand.name}`}
          description="De opgevraagde motie kon niet worden gevonden"
        />
        <h1 className="text-2xl font-bold text-ink mb-4">
          Motie niet gevonden
        </h1>
        <p className="text-ink2 mb-4">
          De motie die je zoekt bestaat niet of is verwijderd.
        </p>
        <Link to="/moties" className="text-petrol hover:text-petrol2 dark:text-petrol dark:hover:text-petrol2">
          Terug naar moties
        </Link>
      </div>
    )
  }

  const policyColor = policyFieldColor(motion.category)

  const structuredData = {
    "@context": "https://schema.org",
    "@type": motion.type === 'burgerinitiatief' ? "PetitionAction" : "GovernmentService",
    "name": motion.title,
    "description": afkappenOpWoordgrens(motion.short_description || '', MAX_TEKEN_STRUCTURED),
    "url": `${brand.publicUrl}/motie/${motion.slug}`,
    "dateCreated": motion.created_at,
    "dateModified": motion.updated_at,
    "creator": {
      "@type": "Person",
      "name": motion.author
    },
    "provider": {
      "@type": "Organization",
      "name": brand.name,
      "url": brand.publicUrl
    },
    "serviceType": motion.type === 'burgerinitiatief' ? 'Burgerinitiatief' : 'Motie',
    "areaServed": {
      "@type": "AdministrativeArea",
      "name": motion.gemeente
    },
    "category": motion.category,
    "status": motion.status
  };

  const seoTitle = `${motion.title} | ${motion.type === 'burgerinitiatief' ? 'Burgerinitiatief' : 'Motie'} ${motion.gemeente} | ${brand.name}`;
  // Dezelfde opbouw en dezelfde afkapregel als de server
  // (api/src/seo.js, platformMetadata). Anders wisselt de description
  // tussen het server-antwoord en de Helmet-tag na de hydratatie.
  const seoDescription = afkappenOpWoordgrens(
    platformBeschrijving({
      korteSamenvatting: motion.short_description,
      soort: motion.type === 'burgerinitiatief' ? 'Burgerinitiatief' : 'Motie',
      gemeente: motion.gemeente,
    }),
    MAX_TEKEN_DESCRIPTION,
  );

  const meta = [
    { icon: <MapPin className="w-4 h-4" />, text: motion.gemeente },
    { icon: <User className="w-4 h-4" />, text: motion.author },
    ...(motieDatum(motion)
      ? [
          {
            icon: <Calendar className="w-4 h-4" />,
            text: motieDatum(motion),
          },
        ]
      : []),
    ...(motion.deadline_date
      ? [
          {
            icon: <Calendar className="w-4 h-4" />,
            text: `Deadline: ${new Date(motion.deadline_date).toLocaleDateString('nl-NL')}`,
          },
        ]
      : []),
  ]

  return (
    <>
      <SEO
        title={seoTitle}
        description={seoDescription}
        keywords={`${motion.category}, ${motion.gemeente}, ${motion.type}, lokale democratie, participatie, stemmen`}
        url={`/motie/${motion.slug}`}
        type="article"
        author={motion.author}
        publishedTime={motion.created_at}
        modifiedTime={motion.updated_at}
        section={motion.category}
        structuredData={structuredData}
      />

      <MotionDetailLayout
        title={motion.title}
        description={motion.short_description}
        policyColor={policyColor}
        backTo="/moties"
        backLabel="Terug naar moties"
        meta={meta}
        aside={
          <div className="space-y-4">
            <MotieTakeupSection
              motionId={motion.id}
              motionType={motion.type}
              policyColor={policyColor}
            />
            {motion.type === 'burgerinitiatief' ? (
              <BurgerinitiatiefSigningSection motion={motion} />
            ) : (
              <MotieVotingSection
                motionId={motion.id}
                votingEnabled={motion.voting_enabled}
                policyColor={policyColor}
              />
            )}
          </div>
        }
        discussion={
          <MotieDiscussionSection motionId={motion.id} categoryColor={policyColor} />
        }
      >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="original">Officiële Tekst</TabsTrigger>
            <TabsTrigger value="simplified" className="flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Burger-Vriendelijke Versie
            </TabsTrigger>
          </TabsList>

          <TabsContent value="original" className="mt-4">
            <div className="text-ink2 text-sm">
              <MotionText content={naarMarkdown(motion.full_description)} />
            </div>
          </TabsContent>

          <TabsContent value="simplified" className="mt-4">
            {!simplifiedText && !motion.simplified_description ? (
              <div className="p-6 border rounded-lg bg-muted/50 text-center">
                <Brain className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                <h3 className="font-medium mb-2">Burger-vriendelijke versie</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Laat AI deze motie omzetten naar eenvoudige, begrijpelijke taal
                </p>
                <Button
                  onClick={() => simplifyMotion(motion)}
                  disabled={simplifyLoading}
                  className="flex items-center gap-2"
                >
                  {simplifyLoading ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Brain className="h-4 w-4" />
                  )}
                  {simplifyLoading ? 'Aan het vereenvoudigen...' : 'Tekst vereenvoudigen'}
                </Button>
              </div>
            ) : (
              <div>
                <div className="text-ink2 text-sm">
                  <MotionText content={simplifiedText || motion.simplified_description || ''} />
                </div>
                <div className="mt-4 pt-4 border-t">
                  <p className="text-xs text-muted-foreground mb-2">
                    Deze tekst is automatisch gegenereerd door AI om de motie begrijpelijker te maken.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      clearSimplifiedText()
                      simplifyMotion(motion)
                    }}
                    disabled={simplifyLoading}
                    className="flex items-center gap-2"
                  >
                    {simplifyLoading ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    Nieuwe versie genereren
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

        <hr className="border-gray-200 dark:border-rule" />

        <div>
          <MotieAttachments motionId={motion.id} />
        </div>
      </MotionDetailLayout>
    </>
  )
}

export default MotieDetail
