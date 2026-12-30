// Typeverklaring voor de gebouwde hologram-bundel.
// De bundel zelf is machinegegenereerd (tools/build-holo-bundle.mjs) en heeft
// geen types. Dit beschrijft alleen wat HoloSeal ervan gebruikt.

declare module '@/vendor/holo.esm.js' {
  export const Holo: new (renderer: unknown, options?: Record<string, unknown>) => any;
  export function shotCamera(camera: unknown, obj: unknown, opts?: Record<string, unknown>): void;
  export function shotRotation(pose: unknown): { x: number; y: number; z: number };
  export const THREE: any;
}
