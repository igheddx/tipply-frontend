import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const fire = vi.hoisted(() => vi.fn())
vi.mock('canvas-confetti', () => ({ default: fire }))

describe('the best-show confetti', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    fire.mockReset()
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as any
  })
  afterEach(() => vi.useRealTimers())

  it('is bigger and longer than the tip page\'s biggest tier (220 pieces, 160 frames, three waves of 60)', async () => {
    const { celebrate } = await import('@/utils/confetti')
    await celebrate()
    vi.advanceTimersByTime(2000)

    const burst = fire.mock.calls[0][0]
    expect(burst.particleCount).toBeGreaterThan(220)
    expect(burst.ticks).toBeGreaterThanOrEqual(220) // a second more than 160 frames at about 60 a second
    const waves = fire.mock.calls.slice(1).map(c => c[0])
    expect(waves.length).toBeGreaterThan(3)
    expect(waves.every(w => w.ticks > 120)).toBe(true)
    expect(waves.reduce((n, w) => n + w.particleCount, 0)).toBeGreaterThan(180)
  })

  it('plays nothing when the device asks for reduced motion', async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as any
    const { celebrate } = await import('@/utils/confetti')
    await celebrate()
    vi.advanceTimersByTime(2000)
    expect(fire).not.toHaveBeenCalled()
  })
})
