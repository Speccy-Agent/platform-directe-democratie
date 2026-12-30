import React from 'react';
import SEO from '@/components/SEO';
import { HeroSection, HeroSteps } from '@/components/HeroSection';
import ExplainerVideo from '@/components/ExplainerVideo';
import MotionsPreview from '@/components/MotionsPreview';
import CommentsSection from '@/components/CommentsSection';
import ActivationSection from '@/components/ActivationSection';
import LocationPrompt from '@/components/LocationPrompt';
import { PolderStatCell, PolderStatStrip } from '@/components/polder/Polder';
import { useMotions } from '@/hooks/useMotions';
import { useGemeenteArchief } from '@/hooks/useGemeenteArchief';
import { brand } from '@/config/branding';

const Index = () => {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": brand.name,
    "description": "Lokale democratie platform voor Nederlandse gemeenten",
    "url": brand.publicUrl,
    "potentialAction": {
      "@type": "SearchAction",
      "target": `${brand.publicUrl}/moties?search={search_term}`,
      "query-input": "required name=search_term"
    },
    "mainEntity": {
      "@type": "GovernmentService",
      "name": "Lokale Democratie Participatie",
      "description": "Platform voor het bekijken, bespreken en stemmen op gemeentelijke moties en burgerinitiatieven",
      "serviceType": "Democratische Participatie",
      "areaServed": {
        "@type": "Country",
        "name": "Nederland"
      }
    }
  };

  return (
    <div className="min-h-screen bg-paper">
      <SEO
        title={`${brand.name} - Lokale Democratie Platform | Participeer in jouw gemeente`}
        description="Bekijk, bespreek en stem op moties in jouw gemeente. Dien burgerinitiatieven in en maak je stem hoorbaar. Doe mee aan de lokale democratie."
        keywords="lokale democratie, gemeente, moties, burgerinitiatieven, participatie, stemmen, raad, politiek, Nederland, gemeenteraad"
        url="/"
        structuredData={structuredData}
      />
      <main>
        <HeroSection />
        <ExplainerVideo />
        <LocationPrompt />
        <HomeStats />
        <HeroSteps />
        <MotionsPreview />
        <CommentsSection />
        <ActivationSection />
      </main>
    </div>
  );
};

/**
 * De activiteitenstrip uit het ontwerp, gevuld met de echte cijfers uit de
 * database. De cijfers veranderen dus met de inhoud van het platform.
 */
const HomeStats = () => {
  const { data: motions = [] } = useMotions();
  const { data: gemeenten = [] } = useGemeenteArchief();

  const deelnemers = motions.reduce((totaal, motie) => totaal + (motie.participant_count || 0), 0);
  const reacties = motions.reduce((totaal, motie) => totaal + (motie.reaction_count || 0), 0);

  return (
    <section className="mx-auto max-w-[1240px] px-6 pt-10">
      <PolderStatStrip>
        <PolderStatCell value={motions.length} label="actieve moties" />
        <PolderStatCell value={deelnemers} label="deelnemende inwoners" />
        <PolderStatCell value={gemeenten.length} label="aangesloten gemeenten" />
        <PolderStatCell value={reacties} label="reacties op moties" />
      </PolderStatStrip>
    </section>
  );
};

export default Index;
