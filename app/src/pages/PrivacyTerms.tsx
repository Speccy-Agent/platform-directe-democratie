
import React from 'react'
import SEO from '@/components/SEO'
import PrivacyTermsContent from '@/components/PrivacyTermsContent'
import { brand } from '@/config/branding'

const PrivacyTerms = () => {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-surface py-8 animate-fade-in">
      <SEO 
        title={`Privacy Beleid & Algemene Voorwaarden | ${brand.name}`}
        description="Lees ons privacy beleid en algemene voorwaarden. Ontdek hoe we omgaan met jouw gegevens bij burgerinitiatieven en moties."
        keywords="privacy beleid, algemene voorwaarden, gegevensbescherming, burgerinitiatieven, moties"
        url="/privacy-voorwaarden"
      />
      <div className="container mx-auto px-4 max-w-4xl">
        <PrivacyTermsContent />
      </div>
    </div>
  )
}

export default PrivacyTerms
