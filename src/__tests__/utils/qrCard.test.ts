import { describe, it, expect } from 'vitest'
import { vi } from 'vitest'
import { withPngDpi, CARD_FORMATS, PRINT_DPI, renderCutSheet, SHEET, SHEET_CARDS } from '@/utils/qrCard'

// A tiny real 1x1 PNG
const PNG_1X1 = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0))

const bytesOf = (blob: Blob) =>
  new Promise<Uint8Array>(resolve => {
    const r = new FileReader()
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer))
    r.readAsArrayBuffer(blob)
  })

describe('print sizes', () => {
  it('has a 4 x 6 card and a US Letter page, both at 300 dpi', () => {
    expect(PRINT_DPI).toBe(300)
    expect(CARD_FORMATS.card).toMatchObject({ width: 4 * 300, height: 6 * 300 })
    expect(CARD_FORMATS.letter).toMatchObject({ width: 8.5 * 300, height: 11 * 300 })
  })

  it('the letter page is tall enough for the card and leaves room on both sides', () => {
    const scale = CARD_FORMATS.letter.height / CARD_FORMATS.card.height
    expect(CARD_FORMATS.card.width * scale).toBeLessThan(CARD_FORMATS.letter.width)
  })
})

describe('writing the print density into a PNG', () => {
  it('adds a pHYs chunk right after the header with 300 dpi', async () => {
    const out = await bytesOf(await withPngDpi(new Blob([PNG_1X1], { type: 'image/png' }), 300))
    const view = new DataView(out.buffer)
    const at = 33 // signature (8) + IHDR chunk (25)
    expect(view.getUint32(at)).toBe(9)
    expect(String.fromCharCode(...out.slice(at + 4, at + 8))).toBe('pHYs')
    expect(view.getUint32(at + 8)).toBe(11811) // pixels per metre at 300 dpi
    expect(view.getUint32(at + 12)).toBe(11811)
    expect(out[at + 16]).toBe(1)
    expect(out.length).toBe(PNG_1X1.length + 21)
  })

  it('writes a correct checksum, so viewers and printers accept the file', async () => {
    const out = await bytesOf(await withPngDpi(new Blob([PNG_1X1]), 300))
    const view = new DataView(out.buffer)
    const crcOf = (bytes: Uint8Array) => {
      let crc = 0xffffffff
      for (const b of bytes) {
        crc ^= b
        for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
      }
      return (crc ^ 0xffffffff) >>> 0
    }
    expect(view.getUint32(33 + 17)).toBe(crcOf(out.slice(33 + 4, 33 + 17)))
  })

  it('leaves everything after the header untouched', async () => {
    const out = await bytesOf(await withPngDpi(new Blob([PNG_1X1])))
    expect(Array.from(out.slice(0, 33))).toEqual(Array.from(PNG_1X1.slice(0, 33)))
    expect(Array.from(out.slice(33 + 21))).toEqual(Array.from(PNG_1X1.slice(33)))
  })

  it('returns something that is not a PNG unchanged', async () => {
    const text = new Blob(['not a png at all, just text that is long enough to pass'], { type: 'text/plain' })
    expect(await withPngDpi(text)).toBe(text)
  })
})

describe('the cut-out sheet', () => {
  const draw = () => {
    const calls: { fn: string; args: number[] }[] = []
    const rotations: number[] = []
    const ctx: any = new Proxy({}, {
      get: (_t, name: string) => {
        if (name === 'drawImage') return (_img: unknown, ...a: number[]) => calls.push({ fn: 'drawImage', args: a })
        if (name === 'strokeRect') return (...a: number[]) => calls.push({ fn: 'strokeRect', args: a })
        if (name === 'rotate') return (r: number) => rotations.push(r)
        return () => {}
      },
      set: () => true
    })
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx) as any
    renderCutSheet({ width: 1200, height: 1800 } as any)
    return { calls, rotations }
  }

  it('is one US Letter page at 300 dpi', () => {
    expect(SHEET).toEqual({ width: 2550, height: 3300 })
  })

  it('fits three 4 x 6 cards, two upright and one on its side', () => {
    const { calls, rotations } = draw()
    expect(SHEET_CARDS).toBe(3)
    expect(calls.filter(c => c.fn === 'drawImage')).toHaveLength(3)
    expect(rotations).toEqual([-Math.PI / 2])
  })

  it('draws a cut line around every card, inside the printable margin and never overlapping', () => {
    const { calls } = draw()
    const boxes = calls.filter(c => c.fn === 'strokeRect').map(c => ({ x: c.args[0], y: c.args[1], w: c.args[2], h: c.args[3] }))
    expect(boxes).toHaveLength(3)
    for (const b of boxes) {
      expect(b.x).toBeGreaterThanOrEqual(75) // 0.25 in clear all round
      expect(b.y).toBeGreaterThanOrEqual(75)
      expect(b.x + b.w).toBeLessThanOrEqual(SHEET.width - 75)
      expect(b.y + b.h).toBeLessThanOrEqual(SHEET.height - 75)
    }
    // the three cards are 4 x 6 in (or 6 x 4 turned): same area, none overlapping another
    for (const b of boxes) expect(b.w * b.h).toBe(1200 * 1800)
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], c = boxes[j]
        const overlap = a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h
        expect(overlap).toBe(false)
      }
  })
})

describe('the card title follows who is tipped', () => {
  const titles = async (audience?: 'self' | 'service' | 'team') => {
    const texts: string[] = []
    const icons: string[] = []
    const ctx: any = new Proxy({}, {
      get: (_t, name: string) => {
        if (name === 'fillText') return (t: string) => texts.push(t)
        if (name === 'measureText') return () => ({ width: 100 })
        return () => {}
      },
      set: () => true
    })
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx) as any
    ;(globalThis as any).Path2D = class {}
    // the logo image never loads in a simulated browser: let it finish at once
    ;(globalThis as any).Image = class { onload: (() => void) | null = null; width = 10; height = 10; set src(_v: string) { setTimeout(() => this.onload?.(), 0) } }
    const { renderQrCard } = await import('@/utils/qrCard')
    await renderQrCard({ width: 10, height: 10 } as any, 'Food 4 Thought', 'card', audience)
    return { texts, icons }
  }

  it('says "Tip the performer" for a person', async () => {
    expect((await titles()).texts).toContain('Tip the performer')
  })

  it('says "Thank our team" for a business, never "performer"', async () => {
    const { texts } = await titles('team')
    expect(texts).toContain('Thank our team')
    expect(texts.join(' ')).not.toMatch(/performer/i)
  })

  it('says "Say thanks" for an individual, with the thank-you lines', async () => {
    const { texts } = await titles('service')
    expect(texts).toContain('Say thanks')
    expect(texts).toContain('Thank you for your support!')
    expect(texts).toContain('Scan to leave a tip. Always appreciated.')
    expect(texts).toContain('Payments securely processed by Stripe.')
    expect(texts.join(' ')).not.toMatch(/performer/i)
  })

  it('leaves a performer\'s card exactly as it was', async () => {
    const { texts } = await titles()
    expect(texts).toContain('Tip the performer')
    expect(texts).toContain('Scan. Choose how to pay. Tap to tip.')
    expect(texts).not.toContain('Thank you for your support!')
    expect(texts).toContain('Secure payments powered by Stripe')
    expect(texts).not.toContain('Payments securely processed by Stripe.')
  })
})
