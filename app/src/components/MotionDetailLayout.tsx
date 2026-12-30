import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export interface DetailMeta {
  icon: React.ReactNode
  text: string
}

interface MotionDetailLayoutProps {
  title: string
  description?: string
  /** De kleur van de categorie; bepaalt de kleur van de kop en de rand. */
  policyColor: string
  backTo: string
  backLabel: string
  /** Labels boven de titel, bijvoorbeeld type, status en nummer. */
  badges?: React.ReactNode
  /** De gegevens onder de titel: gemeente, indiener, datum. */
  meta?: DetailMeta[]
  /** Inhoud van de grote linkerkaart. */
  children: React.ReactNode
  /** Rechterkolom, bijvoorbeeld het stemmenpaneel. */
  aside?: React.ReactNode
  /** Discussie onder de kolommen. */
  discussion?: React.ReactNode
  /** Titel van de grote linkerkaart. */
  cardTitle?: string
}

/**
 * De opmaak van een motiedetailpagina.
 *
 * Zowel een platformmotie (motie/slug) als een archiefmotie
 * (gemeente/moties/id) gebruikt deze opmaak, zodat beide pagina's er
 * hetzelfde uitzien. Alleen de kleur volgt de categorie van de motie.
 */
const MotionDetailLayout: React.FC<MotionDetailLayoutProps> = ({
  title,
  description,
  policyColor,
  backTo,
  backLabel,
  badges,
  meta = [],
  children,
  aside,
  discussion,
  cardTitle = 'Volledige beschrijving',
}) => {
  return (
    <div className="min-h-screen bg-paper">
      {/* Hero */}
      <div
        className="w-full py-8 px-4"
        style={{
          backgroundColor: policyColor + '80',
          backgroundImage: `linear-gradient(135deg, ${policyColor}40, ${policyColor}80)`,
        }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="mb-4">
            <Link
              to={backTo}
              className="inline-flex items-center text-white hover:text-gray-200 font-medium text-sm"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {backLabel}
            </Link>
          </div>

          {badges && <div className="flex flex-wrap items-center gap-2 mb-3">{badges}</div>}

          <h1 className="text-3xl font-bold text-white mb-3">{title}</h1>

          {description && (
            <p className="text-lg text-white/90 mb-4 whitespace-pre-wrap">{description}</p>
          )}

          {meta.length > 0 && (
            <div className="flex items-center gap-4 text-white/80 text-sm">
              {meta.map((m, i) => (
                <div key={i} className="flex items-center gap-2">
                  {m.icon}
                  <span>{m.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inhoud */}
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <Card
              className="mb-4"
              style={{
                borderLeft: `4px solid ${policyColor}`,
                borderTopLeftRadius: '0.5rem',
                borderBottomLeftRadius: '0.5rem',
              }}
            >
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">{cardTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">{children}</CardContent>
            </Card>
          </div>

          <div>{aside}</div>
        </div>

        {discussion && <div className="mt-4">{discussion}</div>}
      </div>
    </div>
  )
}

export default MotionDetailLayout
