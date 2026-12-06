import logger from './logger'

let loader: any = null

/** True when the person has asked their device for less motion: no falling confetti then, the message alone is enough. */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The big celebration: the same burst from the middle and slow fall from the top as the tip page's biggest tier (the tip page keeps its
 * own copy). Never throws: confetti is a treat, not something the screen depends on.
 */
export async function celebrate(): Promise<void> {
  if (prefersReducedMotion()) return
  try {
    if (!loader) loader = (await import('canvas-confetti')).default
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff']
    // Bigger and about a second longer than the tip page's biggest tier: a burst from the middle, then a slow fall from the top in four waves
    loader({ particleCount: 340, spread: 95, startVelocity: 47, origin: { y: 0.6 }, colors, ticks: 220, gravity: 1, decay: 0.92, scalar: 1.2, zIndex: 100 })
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        loader({ particleCount: 80, angle: 90, spread: 160, startVelocity: 18, origin: { x: 0.5, y: -0.1 }, colors, ticks: 180, gravity: 0.7, decay: 0.95, drift: 0, scalar: 1.1, zIndex: 100 })
      }, 250 + i * 300)
    }
  } catch (error) {
    logger.log('Confetti could not load:', error)
  }
}
