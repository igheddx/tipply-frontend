import { describe, it, expect } from 'vitest'
import { accountTerms, toCollectingFor } from '@/utils/accountTerms'

describe('accountTerms', () => {
  it('knows the three kinds and treats anything else as a performer', () => {
    expect(['self', 'service', 'team', 'orchestra', undefined].map(v => toCollectingFor(v))).toEqual(['self', 'service', 'team', 'self', 'self'])
  })

  it('words a service pro as one person who works shifts, never as a performer or a team', () => {
    const t = accountTerms('service')
    expect(t.performer).toBe(false)
    expect(t.team).toBe(false)
    expect(t.tipTitle('Maria')).toBe('Tip Maria')
    expect([t.nameLabel, t.session, t.tippers, t.fallbackName]).toEqual(['Display name', 'shift', 'Guests', 'Your name'])
    expect(Object.values(t).filter(v => typeof v === 'string').join(' ')).not.toMatch(/performer|stage|fans|team|business/i)
  })

  it('keeps the performer and business wording as it was', () => {
    expect(accountTerms('self').session).toBe('show')
    expect(accountTerms('team').tipTitle('Sweet Crumbs')).toBe('Thank the team at Sweet Crumbs')
    expect(accountTerms('team').team).toBe(true)
  })
})
