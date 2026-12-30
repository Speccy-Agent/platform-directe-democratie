import React from 'react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { PolderEyebrow } from '@/components/polder/Polder';

const ActivationSection = () => {
  return (
    <section className="mx-auto max-w-[1240px] px-6 py-12">
      <div className="rounded-[18px] border border-rule bg-surface px-6 py-12 text-center sm:px-8">
        <PolderEyebrow>Meedoen</PolderEyebrow>
        <h2 className="mt-2 font-display text-[27px] font-semibold tracking-[-0.02em] text-ink">
          Klaar om je stem te laten horen?
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-[16px] leading-relaxed text-ink2">
          Word onderdeel van een groeiende gemeenschap van betrokken burgers die samen werken
          aan een betere toekomst voor jouw gemeente.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button
            asChild
            size="lg"
            className="rounded-full bg-petrol-fill px-8 font-semibold text-white hover:bg-petrol-fill-hover"
          >
            <Link to="/auth">Gratis registreren</Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="lg"
            className="rounded-full border border-rule bg-surface px-8 font-semibold text-ink hover:border-petrol hover:text-petrol"
          >
            <Link to="/moties">Verken moties</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default ActivationSection;
