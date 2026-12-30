import React from 'react'
import { PolderEyebrow, PolderHeading } from '@/components/polder/Polder'
import { brand } from '@/config/branding'

/**
 * De uitlegvideo "een volksverhaal" (2:25) onder de header van de homepage.
 *
 * De video staat als bestand in public/media (webversie, 720p) met een poster.
 * De volledige 1080p-versie staat in projects/comotie/promo/volksverhaal/Export/Final/.
 */
const ExplainerVideo: React.FC = () => {
  return (
    <section className="mx-auto max-w-[1240px] px-6 pt-10" aria-labelledby="explainer-titel">
      <div className="rounded-[18px] border border-rule bg-surface p-5 sm:p-8">
        <PolderEyebrow>Zo werkt het</PolderEyebrow>
        <PolderHeading as="h2" className="mt-2" id="explainer-titel">
          {brand.name} in het kort
        </PolderHeading>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-ink2">
          Een volksverhaal over directe democratie: wat de raad beslist, hoe jij achteraf meestemt, en hoe
          de community de koers van het platform bepaalt.
        </p>
        <div className="mt-6 overflow-hidden rounded-[18px] border border-rule bg-ink">
          <video
            className="aspect-video w-full"
            controls
            playsInline
            preload="metadata"
            poster="/media/comotie-volksverhaal-poster.jpg"
          >
            <source src="/media/comotie-volksverhaal.mp4" type="video/mp4" />
            Je browser kan deze video niet afspelen. Kijk op {brand.publicUrl.replace(/^https?:\/\//, '')} voor de uitleg.
          </video>
        </div>
      </div>
    </section>
  )
}

export default ExplainerVideo
