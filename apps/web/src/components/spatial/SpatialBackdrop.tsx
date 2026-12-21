/**
 * Atmospheric Heritage Depth backdrop.
 * Soft warm architectural illumination, gentle tonal variation, and barely
 * perceptible organic material texture — zero square grids, graph lines,
 * coordinate rings, neon, or heavy grain.
 */
export function SpatialBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden spatial-canvas-light"
    >
      {/* Broad diffused antique-gold architectural light well (upper right) */}
      <div
        className="absolute -top-52 -right-40 h-[760px] w-[760px] opacity-65 dark:opacity-50"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(200,169,107,0.34) 0%, rgba(242,232,214,0.16) 42%, transparent 72%)',
        }}
      />

      {/* Soft warm chocolate / beige tonal lift (upper left) */}
      <div
        className="absolute top-[12%] -left-56 h-[680px] w-[680px] opacity-55 dark:opacity-45"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(242,232,214,0.58) 0%, rgba(125,98,45,0.08) 46%, transparent 74%)',
        }}
      />

      {/* Restrained mid-page warm light pool giving translucent glass soft tonal contrast */}
      <div
        className="absolute top-[42%] right-[12%] h-[620px] w-[740px] opacity-42 dark:opacity-30"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(200,169,107,0.22) 0%, rgba(180,91,74,0.07) 48%, transparent 74%)',
        }}
      />

      {/* Grounded lower-left warm ambient diffusion */}
      <div
        className="absolute bottom-[-160px] left-[4%] h-[640px] w-[720px] opacity-50 dark:opacity-38"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(125,98,45,0.14) 0%, rgba(242,232,214,0.14) 45%, transparent 74%)',
        }}
      />

      {/* Whisper-soft organic architectural material texture (no repeating grid lines) */}
      <div className="absolute inset-0 heritage-texture" />

      {/* Gentle edge vignette to quiet outer margins without darkening to black */}
      <div
        className="absolute inset-0 opacity-45 dark:opacity-55"
        style={{
          background:
            'radial-gradient(120% 90% at 50% 42%, transparent 56%, rgba(59,47,42,0.09) 100%)',
        }}
      />
    </div>
  );
}
