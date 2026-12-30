import React from 'react';
import { PolderEyebrow } from '@/components/polder/Polder';

interface MotiesHeaderProps {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  /** Knoppen of andere inhoud onder de introductie. */
  children?: React.ReactNode;
}

const MotiesHeader = ({
  title = 'Moties',
  subtitle = 'Verkies actieve democratische procedures in jouw gemeente en doe mee aan het debat.',
  eyebrow = 'Moties',
  children,
}: MotiesHeaderProps) => {
  return (
    <section className="border-b border-rule bg-surface px-6 py-12">
      <div className="mx-auto max-w-[1240px]">
        <PolderEyebrow>{eyebrow}</PolderEyebrow>
        <h1 className="mt-2 font-display text-[40px] font-bold leading-[1.1] tracking-[-0.025em] text-ink">
          {title}
        </h1>
        <p className="mt-3 max-w-3xl text-[19px] leading-relaxed text-ink2">{subtitle}</p>
        {children}
      </div>
    </section>
  );
};

export default MotiesHeader;
