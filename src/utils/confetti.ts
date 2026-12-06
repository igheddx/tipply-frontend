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
    loader({ particleCount: 220, spread: 90, startVelocity: 45, origin: { y: 0.6 }, colors, ticks: 160, gravity: 1, decay: 0.92, scalar: 1.2, zIndex: 100 })
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        loader({ particleCount: 60, angle: 90, spread: 160, startVelocity: 18, origin: { x: 0.5, y: -0.1 }, colors, ticks: 120, gravity: 0.7, decay: 0.95, drift: 0, scalar: 1.1, zIndex: 100 })
      }, 250 + i * 250)
    }
  } catch (error) {
    logger.log('Confetti could not load:', error)
  }
}
