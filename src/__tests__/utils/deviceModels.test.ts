import { describe, it, expect } from 'vitest'
import {
  clampEffect,
  defaultEffectConfigFor,
  defaultEffectConfigForModel,
  effectConfigForModel,
  hasSoundChoice,
  lightEffectsFor,
  normalizeModel,
  DEFAULT_TIP_AMOUNTS
} from '@/utils/deviceConfig'

const amounts = DEFAULT_TIP_AMOUNTS

describe('device models', () => {
  it('treats a missing or unknown model as Prototype 3, so existing devices are unchanged', () => {
    expect(normalizeModel(undefined)).toBe('prototype3')
    expect(normalizeModel('')).toBe('prototype3')
    expect(normalizeModel('whatever')).toBe('prototype3')
    expect(normalizeModel('prototype1')).toBe('prototype1')
  })

  it('offers three lights on a Prototype 1 and six otherwise', () => {
    expect(lightEffectsFor('prototype1').map(e => e.value)).toEqual(['effect1', 'effect2', 'effect3'])
    // a Prototype 1 names its three lights Flash, Swirl and Breathing; a Prototype 3 keeps its own names
    expect(lightEffectsFor('prototype1').map(e => e.label)).toEqual(['Flash', 'Swirl', 'Breathing'])
    expect(lightEffectsFor('prototype3')[0].label).toBe('Emerald Rise')
    expect(lightEffectsFor('prototype3')).toHaveLength(6)
    expect(lightEffectsFor(undefined)).toHaveLength(6)
  })

  it('has no tone or volume choice on a Prototype 1', () => {
    expect(hasSoundChoice('prototype1')).toBe(false)
    expect(hasSoundChoice('prototype3')).toBe(true)
    expect(hasSoundChoice(undefined)).toBe(true)
  })

  it('shares the three lights in pairs on a Prototype 1 and keeps one per position on a Prototype 3', () => {
    expect(defaultEffectConfigForModel(amounts, 'prototype1')).toEqual({ '5': 'effect1', '10': 'effect1', '15': 'effect2', '20': 'effect2', '50': 'effect3', '100': 'effect3' })
    expect(defaultEffectConfigForModel(amounts, 'prototype3')).toEqual(defaultEffectConfigFor(amounts))
    expect(defaultEffectConfigForModel(amounts, undefined)).toEqual(defaultEffectConfigFor(amounts))
  })

  it('replaces a light the unit does not have with its last one', () => {
    expect(clampEffect('prototype1', 'effect4')).toBe('effect3')
    expect(clampEffect('prototype1', 'effect5')).toBe('effect3')
    expect(clampEffect('prototype1', 'effect2')).toBe('effect2')
    expect(clampEffect('prototype3', 'effect6')).toBe('effect6')
  })

  it('shows the pairs for a Prototype 1 that was never customised, and fits a customised one', () => {
    expect(effectConfigForModel(undefined, amounts, 'prototype1')).toEqual({ '5': 'effect1', '10': 'effect1', '15': 'effect2', '20': 'effect2', '50': 'effect3', '100': 'effect3' })
    const customised = JSON.stringify({ '5': 'effect5', '10': 'effect2', '15': 'effect2', '20': 'effect1', '50': 'effect6', '100': 'effect3' })
    expect(effectConfigForModel(customised, amounts, 'prototype1')).toEqual({ '5': 'effect3', '10': 'effect2', '15': 'effect2', '20': 'effect1', '50': 'effect3', '100': 'effect3' })
    // a Prototype 3 keeps exactly what it saved
    expect(effectConfigForModel(customised, amounts, 'prototype3')['5']).toBe('effect5')
  })
})
