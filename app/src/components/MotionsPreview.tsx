import React from 'react';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useMotions } from '@/hooks/useMotions';
import { HomeMotionCard } from './MotionCard/HomeMotionCard';
import { Motion } from '@/lib/supabase';
import { PolderEyebrow } from '@/components/polder/Polder';

const MotionsPreview = () => {
  const { data: motions, isLoading, error, isError } = useMotions();
  const navigate = useNavigate();

  console.log('MotionsPreview - Loading:', isLoading, 'Error:', error, 'Motions:', motions?.length);

  // Show only first 6 motions for preview
  const previewMotions = motions?.slice(0, 6) || [];

  const handleMotionClick = (motion: Motion) => {
    if (motion.slug) {
      navigate(`/motie/${motion.slug}`);
    } else {
      navigate(`/motie/${motion.id}`);
    }
  };

  const kop = (
    <div>
      <PolderEyebrow>Wat er nu speelt</PolderEyebrow>
      <h2 className="mt-2 font-display text-[27px] font-semibold tracking-[-0.02em] text-ink">
        Actuele moties
      </h2>
    </div>
  );

  if (isLoading) {
    return (
      <section className="mx-auto max-w-[1240px] px-6 py-12">
        <div className="mb-6">{kop}</div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="animate-pulse">
              <div className="h-48 rounded-[18px] border border-rule bg-surface2"></div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error || isError) {
    console.error('MotionsPreview error:', error);
    return (
      <section className="mx-auto max-w-[1240px] px-6 py-12">
        <div className="mb-6">{kop}</div>
        <div className="rounded-[18px] border border-rule bg-surface px-6 py-8 text-center">
          <p className="text-ink2">
            Er konden geen moties worden geladen. Probeer het later opnieuw.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1240px] px-6 py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          {kop}
          <p className="mt-1 text-[14.5px] text-ink2">
            Ontdek waar jouw gemeente nu over beslist
          </p>
        </div>
        <Button
          asChild
          variant="ghost"
          className="rounded-full border border-rule bg-surface font-semibold text-ink hover:border-petrol hover:text-petrol"
        >
          <Link to="/moties" onClick={() => window.scrollTo(0, 0)}>
            <span>Alle moties</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {previewMotions.length === 0 ? (
        <div className="rounded-[18px] border border-rule bg-surface px-6 py-8 text-center">
          <p className="text-ink2">Er zijn nog geen moties beschikbaar.</p>
          <p className="mt-2 text-[14px] text-ink3">
            Kom later terug om de nieuwste moties te bekijken.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {previewMotions.map((motion) => (
            <HomeMotionCard
              key={motion.id}
              motion={motion}
              onMotionClick={handleMotionClick}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default MotionsPreview;
