import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Users, FileText, Vote } from 'lucide-react';
import { useActiveSiteImage } from '@/hooks/useActiveSiteImage';
import PolderFlock from '@/components/polder/PolderFlock';
import { PolderButton, PolderEyebrow } from '@/components/polder/Polder';
import { brand } from '@/config/branding';

/**
 * De hero volgens ontwerp "04 - poldergroen".
 *
 * De achtergrondfoto komt nog steeds uit de database (`site_images`), zodat
 * een beheerder hem kan wisselen. Daarover ligt de zwerm uit de
 * ontwerpstudio.
 *
 * De hero leest tegen de foto, niet tegen een vlak. Daarom ligt er geen
 * sluier over de beeld: elk tekstblok heeft een eigen tint en de letters
 * staan scherp, zonder glow of rand. Zo blijft de polderfoto zichtbaar én
 * de tekst leesbaar.
 */
export const HeroSection = () => {
  const { imageUrl: heroImageUrl } = useActiveSiteImage('homepage_hero');

  const fallbackImageUrl = '/polder/hero-panorama.jpg';
  const backgroundImageUrl = heroImageUrl || fallbackImageUrl;

  return (
    <section className="relative isolate min-h-[520px] overflow-hidden md:min-h-[600px]">
      {/* Achtergrondfoto */}
      <picture className="absolute inset-0 -z-30 h-full w-full">
        <img
          src={backgroundImageUrl}
          alt="Gemeenteraad in vergadering"
          className="h-full w-full object-cover"
          style={{ objectPosition: 'center bottom' }}
          loading="eager"
          fetchPriority="high"
          decoding="sync"
        />
      </picture>

      {/* De zwerm uit de ontwerpstudio */}
      <PolderFlock
        variant={3}
        base="#12606E"
        accent="#2F7A55"
        paper="#F6F9F8"
        className="-z-10"
      />

      <div className="relative z-10 mx-auto max-w-[1240px] px-6 py-14 sm:py-20 lg:py-24">
        <div className="md:max-w-[62%]">
          <PolderEyebrow className="text-hero-eyebrow">
            {brand.name} · lokale democratie
          </PolderEyebrow>

          <h1 className="mt-3.5 max-w-[19ch] font-display text-[40px] font-bold leading-[1.1] tracking-[-0.025em] text-hero-h1 sm:text-[52px]">
            Wat er nu speelt in jouw gemeente. Jij kunt meestemmen.
          </h1>

          <p className="mt-3.5 max-w-[52ch] text-[19px] leading-relaxed text-hero-lead">
            {brand.name} is het platform waar inwoners van Nederlandse gemeenten de moties van hun
            eigen gemeente lezen, becommentariëren en op stemmen. Bestaande raadsmoties staan
            hier open. En je kunt zelf een burgermotie indienen.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <PolderButton asChild className="bg-petrol-fill px-5 py-3 text-[15px] text-white hover:bg-petrol-fill-hover">
              <Link to="/auth" className="inline-flex items-center gap-2">
                Gratis meedoen
                <ArrowRight className="h-4 w-4" />
              </Link>
            </PolderButton>
            <PolderButton
              asChild
              variant="ghost"
              className="border-hero-rule bg-hero-surface px-5 py-3 text-[15px] text-hero-h1 hover:border-hero-rule hover:text-hero-h1"
            >
              <Link to="/moties" className="inline-flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Bekijk de moties
              </Link>
            </PolderButton>
          </div>
        </div>
      </div>
    </section>
  );
};

/**
 * De drie stappen uit het ontwerp, als uitleg onder de hero.
 * De inhoud is dezelfde functionaliteit als voorheen, alleen in de vorm
 * van het ontwerp.
 */
export const HeroSteps = () => {
  const steps = [
    {
      icon: Users,
      title: 'Kies je gemeente',
      body: 'Zoek je woonplaats en zie direct de moties die daar spelen.',
    },
    {
      icon: FileText,
      title: 'Lees en becommentarieer',
      body: 'Volg de voortgang en laat je vragen of bezwaren horen.',
    },
    {
      icon: Vote,
      title: 'Stem en dien zelf in',
      body: 'Breng je stem uit en dien zelf een burgermotie in.',
    },
  ];

  return (
    <section className="mx-auto max-w-[1240px] px-6 py-14">
      <PolderEyebrow>Zo werkt het</PolderEyebrow>
      <h2 className="mt-2 font-display text-[27px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
        Drie stappen, van account tot stem
      </h2>

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {steps.map((step, index) => (
          <div
            key={step.title}
            className="rounded-[18px] border border-rule bg-surface p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(10,20,25,0.08)]"
          >
            <div className="font-display text-[30px] leading-none text-petrol">
              {String(index + 1).padStart(2, '0')}
            </div>
            <div className="mt-4 mb-2 flex items-center gap-2">
              <step.icon className="h-5 w-5 text-petrol" aria-hidden="true" />
              <b className="text-[16px] font-semibold text-ink">{step.title}</b>
            </div>
            <p className="text-[14.5px] leading-relaxed text-ink2">{step.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
};
