import React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'

/**
 * Vormprimitieven van ontwerp "04 - poldergroen".
 *
 * Deze componenten bevatten geen data en geen logica. Ze geven de vorm van
 * het ontwerp weer, zodat pagina's dezelfde opmaak delen zonder dat de
 * bestaande hooks, API-aanroepen of accounts worden aangeraakt.
 */

/** Kaart: wit oppervlak, dunne lijn, ruige hoek volgens het ontwerp. */
export const PolderCard = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-[18px] border border-rule bg-surface text-ink transition-all duration-200',
      className
    )}
    {...props}
  />
))
PolderCard.displayName = 'PolderCard'

export const PolderCardBody = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-5', className)} {...props} />
))
PolderCardBody.displayName = 'PolderCardBody'

/** Eyebrow: kleine, uitgesproken label boven een kop. */
export const PolderEyebrow = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p
    className={cn(
      'text-xs font-bold uppercase tracking-[0.14em] text-petrol',
      className
    )}
    {...props}
  />
)

/** Kop met displayfont, zoals de h1/h2/h3 uit het ontwerp. */
export const PolderHeading = ({
  as: Tag = 'h2',
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement> & { as?: 'h1' | 'h2' | 'h3' }) => {
  const size =
    Tag === 'h1'
      ? 'text-[40px] leading-[1.1]'
      : Tag === 'h2'
        ? 'text-[27px] leading-[1.15]'
        : 'text-[19px] leading-[1.25]'
  return (
    <Tag
      className={cn(
        'font-display tracking-[-0.02em] text-ink',
        size,
        className
      )}
      {...props}
    />
  )
}

/** Inleidende tekst in de kleur van het ontwerp. */
export const PolderLead = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p
    className={cn('text-[19px] leading-relaxed text-ink2 max-w-[62ch]', className)}
    {...props}
  />
)

/** Pill-vormige knop: de primaire vorm uit het ontwerp. */
export const PolderButton = ({
  variant = 'primary',
  className,
  asChild = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost'
  asChild?: boolean
}) => {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-petrol focus-visible:ring-offset-2',
        variant === 'primary'
          ? 'bg-petrol-fill text-white hover:bg-petrol-fill-hover'
          : 'border border-rule bg-surface text-ink hover:border-petrol hover:text-petrol',
        className
      )}
      {...props}
    />
  )
}

/** Statuslabel: het pill-label met de kleuren uit het ontwerp. */
export const PolderStatusBadge = ({
  tone = 'neutral',
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: 'neutral' | 'stemming' | 'behandeling' | 'afgewezen'
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
      tone === 'stemming' && 'bg-groen text-white',
      tone === 'behandeling' && 'bg-surface2 text-petrol',
      tone === 'afgewezen' && 'bg-surface2 text-ink3',
      tone === 'neutral' && 'bg-surface2 text-ink2',
      className
    )}
    {...props}
  />
)

/** Categorielabel met het puntje uit het ontwerp. */
export const PolderCategory = ({
  color,
  children,
  className,
}: {
  color?: string
  children: React.ReactNode
  className?: string
}) => (
  <span
    className={cn('inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ink2', className)}
  >
    <i
      className="block h-[9px] w-[9px] shrink-0 rounded-[2px]"
      style={{ background: color || 'hsl(var(--petrol))' }}
      aria-hidden="true"
    />
    {children}
  </span>
)

/** Stemverhouding als twee balken naast elkaar, volgens het ontwerp. */
export const PolderVoteBar = ({
  votes_voor,
  votes_tegen,
  total_votes,
  className,
}: {
  votes_voor: number
  votes_tegen: number
  total_votes: number
  className?: string
}) => {
  const voor = total_votes > 0 ? (votes_voor / total_votes) * 100 : 0
  const tegen = total_votes > 0 ? (votes_tegen / total_votes) * 100 : 0
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface2', className)}>
      <div className="flex h-full">
        <div
          className="block h-full bg-petrol transition-all duration-300"
          style={{ width: `${voor}%`, minWidth: voor > 0 ? '2px' : 0 }}
        />
        <div
          className="block h-full bg-ink3/45 transition-all duration-300"
          style={{ width: `${tegen}%`, minWidth: tegen > 0 ? '2px' : 0 }}
        />
      </div>
    </div>
  )
}

/** Statistiekcel: het rijtje met vier getallen uit het ontwerp. */
export const PolderStatCell = ({
  value,
  label,
  className,
}: {
  value: React.ReactNode
  label: string
  className?: string
}) => (
  <div className={cn('bg-surface px-4 py-4', className)}>
    <b className="block font-display text-[26px] leading-none tracking-[-0.02em] text-ink">
      {value}
    </b>
    <span className="text-[13px] text-ink3">{label}</span>
  </div>
)

/** Wrapper voor het rijtje van statistiekcellen. */
export const PolderStatStrip = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => (
  <div
    className={cn(
      'grid gap-px overflow-hidden rounded-[18px] border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4',
      className
    )}
  >
    {children}
  </div>
)
