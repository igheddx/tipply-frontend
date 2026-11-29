import { describe, it, expect } from 'vitest'
import { accountTerms } from '@/utils/accountTerms'

describe('accountTerms', () => {
  it('uses performer words for a person', () => {
    const t = accountTerms('self')
    expect(t.nameLabel).toBe('Stage name')
    expect(t.previewHeading).toBe('How fans see you')
    expect(t.tipTitle('Dave Lovett')).toBe('Tip Dave Lovett')
    expect(t.fallbackName).toBe('Performer')
    expect(t.tippers).toBe('Fans')
  })

  it('treats a missing or unknown value as a person', () => {
    expect(accountTerms(undefined).nameLabel).toBe('Stage name')
    expect(accountTerms(null).team).toBe(false)
    expect(accountTerms('band').team).toBe(false)
  })

  it('never says performer, stage, audience or fans for a business or team', () => {
    const t = accountTerms('team')
    const words = [t.nameLabel, t.nameHint, t.namePlaceholder, t.nameAndBioTitle, t.bioHint, t.bioPlaceholder, t.previewHeading, t.tipTitle('Sweet Crumbs'), t.fallbackName, t.tippers, t.audience].join(' | ')
    expect(words).not.toMatch(/performer|stage|audience|fans/i)
    expect(t.tipTitle('Sweet Crumbs')).toBe('Thank the team at Sweet Crumbs')
    expect(t.nameLabel).toBe('Business or team name')
  })

  it('calls a business stretch of collecting a service day, never a show', () => {
    const t = accountTerms('team')
    expect([t.session, t.sessions, t.Session, t.Sessions, t.tonight, t.wherePrompt, t.whereTitle, t.returnUnit].join(' | ')).not.toMatch(/show|night|playing|perform/i)
    expect(t.Sessions).toBe('Service days')
    expect(accountTerms('self').Sessions).toBe('Shows')
  })
})
