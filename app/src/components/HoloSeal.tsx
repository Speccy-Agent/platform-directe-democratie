import { useEffect, useRef, useState } from 'react';
import { brand } from '@/config/branding';

/**
 * Het stempelzegel met hologram.
 *
 * Een klein hologram dat verschijnt zodra er is gestemd: het woordmerk
 * als hologrambeeld in een blauw filmpje, met een zegelpatroon erachter.
 *
 * De 3D-kit (three.js + holospot) is zwaar, dus hij wordt pas geladen op het
 * moment dat het zegel echt nodig is: zichtbaar in beeld, geen bewegingsreductie,
 * geen data-sparende verbinding en een browser met WebGL 2. Lukt dat niet, dan
 * blijft de statische PNG staan.
 */

type HoloModule = {
  Holo: new (renderer: unknown, options?: Record<string, unknown>) => any;
  shotCamera: (camera: unknown, obj: unknown, opts?: Record<string, unknown>) => void;
  shotRotation: (pose: unknown) => { x: number; y: number; z: number };
  THREE: any;
};

const HOLO_MODULE = () => import('@/vendor/holo.esm.js') as Promise<HoloModule>;
const SUBJECT_URL = '/holo/assets/holo3d/comotie.sdf';
const STATIC_URL = '/holo/seal-static.png';

let modulePromise: Promise<HoloModule> | null = null;

/** De kit één keer laden voor de hele sessie, niet per zegel. */
function loadHolo(): Promise<HoloModule> {
  if (!modulePromise) {
    modulePromise = HOLO_MODULE();
  }
  return modulePromise;
}

/** Kan deze browser het zegel tekenen? */
function canRenderHologram(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;

  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData) return false;
  if (connection?.effectiveType && ['slow-2g', '2g'].includes(connection.effectiveType)) return false;

  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

interface HoloSealProps {
  /** Breedte in pixels. De hoogte volgt de verhouding van het zegel (120:70). */
  width?: number;
  className?: string;
  /** Toegankelijke beschrijving. */
  label?: string;
}

export function HoloSeal({ width = 240, className = '', label = `Holografisch ${brand.name}-stempelzegel` }: HoloSealProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const height = Math.round(width * 0.58);

  useEffect(() => {
    if (!canRenderHologram()) return;
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let cleanupScene: (() => void) | null = null;

    // Pas laden als het zegel daadwerkelijk in beeld komt.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        start();
      },
      { rootMargin: '200px' }
    );
    observer.observe(host);

    function start() {
      loadHolo()
        .then((mod) => {
          if (disposed) return;
          const { Holo, shotCamera, shotRotation, THREE } = mod;

          const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
          renderer.setClearAlpha(0);
          renderer.setSize(width, height, false);
          renderer.domElement.style.width = '100%';
          renderer.domElement.style.height = '100%';
          renderer.domElement.style.display = 'block';
          host.appendChild(renderer.domElement);

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera();

          const holo = new Holo(renderer, {
            background: 'black',
            compose: 'over',
            assets: '/holo/assets/',
            quality: 'low',
          });

          const card = holo.card({
            material: 'volume',
            look: 'card',
            widthMm: 120,
            heightMm: 70,
            settings: {
              'volume.subject': SUBJECT_URL,
              'volume.type': 'reflection',
              'volume.colour': 470,
              'volume.depth': -6,
              'volume.size': 62,
              'volume.efficiency': 1,
              'volume.selectivity': 40,
              'volume.speckle': 0.2,
              'volume.glare': 0.4,
              'volume.backdrop': 'seal',
              'volume.patternStrength': 2,
              'studio.spotB.on': true,
              'studio.spotB.dir': { x: -0.25, y: -0.68 },
              'studio.spotB.radiance': 30,
              'display.ev': 0.9,
            },
          });
          scene.add(card);

          const obj = holo.get(card);
          const rest = shotRotation(obj.pose);
          shotCamera(camera, obj, { aspect: width / height });

          const target = { y: 0.2 };
          renderer.setAnimationLoop(() => {
            card.rotation.set(rest.x, rest.y + target.y, rest.z, 'XYZ');
            holo.render(scene, camera);
          });

          // Meebewezen met de muis, zoals een echt stempel in het licht.
          const onMove = (event: PointerEvent) => {
            const rect = host.getBoundingClientRect();
            const y = ((event.clientY - rect.top) / rect.height - 0.5) * 0.35;
            target.y = 0.2 + y;
          };
          host.addEventListener('pointermove', onMove);

          cleanupScene = () => {
            host.removeEventListener('pointermove', onMove);
            renderer.setAnimationLoop(null);
            renderer.dispose();
            renderer.domElement.remove();
          };

          setLive(true);
        })
        .catch(() => {
          // Kit laden of initialiseren mislukt: de statische PNG blijft staan.
        });
    }

    return () => {
      disposed = true;
      observer.disconnect();
      cleanupScene?.();
    };
  }, [width, height]);

  return (
    <div
      ref={hostRef}
      className={className}
      role="img"
      aria-label={label}
      style={{
        position: 'relative',
        width,
        aspectRatio: '120 / 70',
        borderRadius: 12,
        overflow: 'hidden',
        // Het hologram heeft een donker filmpje. Op een donker vlak leest het
        // als een sticker; op wit zou het wegvallen, dus het vlak is altijd donker.
        background: '#0b1220',
        boxShadow: 'inset 0 0 0 1px rgba(147,197,253,.18)',
      }}
    >
      {/* De statische versie blijft onder de 3D-versie staan, en blijft zichtbaar
          zodra de kit niet geladen kan worden. */}
      <img
        src={STATIC_URL}
        alt=""
        aria-hidden="true"
        width={width}
        height={height}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: live ? 0 : 1,
          transition: 'opacity 400ms ease-out',
        }}
      />
    </div>
  );
}

export default HoloSeal;
