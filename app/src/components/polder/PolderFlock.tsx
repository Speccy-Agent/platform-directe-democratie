import React, { useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    ComotieFlock?: {
      BoidFlock: new (
        canvas: HTMLCanvasElement,
        options: Record<string, unknown>
      ) => {
        setPaused: (paused: boolean) => void
        setReducedMotion: (reduced: boolean) => void
        destroy: () => void
      }
      DEFAULT_PARAMS: Record<string, unknown>
    }
  }
}

/**
 * De zwerm uit de ontwerpstudio, gebruikt als achtergrond van de hero.
 *
 * De motor zelf staat in `public/polder/flock.js` en is dezelfde bundel als
 * die in de schetsen draait. De variant bepaalt de seed, dus elke richting
 * start met een eigen vlucht. Bij `prefers-reduced-motion` blijft de zwerm
 * staan: de motor tekent dan één statisch frame.
 */
export const PolderFlock = ({
  variant = 0,
  base = '#12606E',
  accent = '#2F7A55',
  paper = '#F6F9F8',
  className,
}: {
  variant?: number
  base?: string
  accent?: string
  paper?: string
  className?: string
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const flockRef = useRef<{
    setPaused: (paused: boolean) => void
    setReducedMotion: (reduced: boolean) => void
    destroy: () => void
  } | null>(null)
  const [ready, setReady] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    let beëindigd = false
    const canvas = canvasRef.current
    if (!canvas) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const start = () => {
      if (beëindigd || !window.ComotieFlock) return
      const engine = window.ComotieFlock
      const flock = new engine.BoidFlock(canvas, {
        params: { ...engine.DEFAULT_PARAMS },
        palette: { base, accent, paper },
        variant,
      })
      flock.setReducedMotion(reduced)
      flockRef.current = flock
      ;(canvas as HTMLCanvasElement & { __flock?: unknown }).__flock = flock
      setReady(true)
    }

    if (window.ComotieFlock) {
      start()
    } else {
      const script = document.createElement('script')
      script.src = '/polder/flock.js'
      script.async = true
      script.onload = start
      script.onerror = () => {
        /* Zonder motor blijft de hero de foto en de tekst tonen. */
      }
      document.head.appendChild(script)
    }

    return () => {
      beëindigd = true
      flockRef.current?.destroy?.()
      flockRef.current = null
    }
  }, [variant, base, accent, paper])

  const togglePause = () => {
    const volgende = !paused
    setPaused(volgende)
    flockRef.current?.setPaused(volgende)
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full ${className || ''}`}
      />
      {ready && (
        <button
          type="button"
          onClick={togglePause}
          aria-pressed={paused}
          aria-label={paused ? 'Zwermanimatie afspelen' : 'Zwermanimatie pauzeren'}
          className="absolute bottom-5 right-5 z-10 inline-flex items-center gap-2 rounded-full border border-rule bg-surface px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:border-petrol hover:text-petrol"
        >
          {paused ? 'Laat bewegen' : 'Even stilstaan'}
        </button>
      )}
    </>
  )
}

export default PolderFlock
