import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Dark mode recolors light Tailwind classes one by one in index.css. A hover or active color written for the light theme
 * (hover:bg-slate-200) shows up as a bright flash in dark mode unless it has its own dark rule. This is how "Seen" and "Close"
 * on the Live page turned white on hover. Any light hover/active background used in the app must be mapped.
 */
const LIGHT = /^(?:hover|active):bg-(?:slate-(?:50|100|200|300)|white|brand-(?:50|100)|red-50|red-100|green-50|amber-50|yellow-50)$/

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(f => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return f === '__tests__' ? [] : walk(p)
    return p.endsWith('.tsx') ? [p] : []
  })

describe('dark theme hover colors', () => {
  const css = readFileSync(join(__dirname, '../index.css'), 'utf8')
  const used = new Set<string>()
  for (const file of walk(join(__dirname, '..'))) {
    for (const m of readFileSync(file, 'utf8').matchAll(/(?:hover|active):bg-[a-z0-9-]+(?:\/[0-9]+)?/g)) {
      if (LIGHT.test(m[0])) used.add(m[0])
    }
  }

  it('finds the light hover colors the app uses', () => {
    expect(used.size).toBeGreaterThan(3)
  })

  it.each([...used].sort())('%s has a dark rule', cls => {
    const [variant, rest] = cls.split(':')
    const selector = `.portal-dark .${variant}\\:${rest.replace('/', '\\/')}:${variant}`
    expect(css).toContain(selector)
  })
})
