// Shared device configuration options (light effects, sounds, volume) for the portal.
// Light Effect 4-6 and the sound options apply to Prototype3 devices only.

// Tip amounts every performer starts with; each performer picks six from ALLOWED_TIP_AMOUNTS (whole dollars, shown smallest to largest)
export const DEFAULT_TIP_AMOUNTS = [5, 10, 15, 20, 50, 100]
export const ALLOWED_TIP_AMOUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100]
export const TIP_AMOUNT_COUNT = 6
export const MIN_TIP_AMOUNT = 2 // no $1 tips
export const MAX_TIP_AMOUNT = 500

// Returns an error message when the amounts are not a valid choice of six, otherwise null
export const validateTipAmounts = (amounts: number[]): string | null => {
  if (amounts.length !== TIP_AMOUNT_COUNT) return `Pick exactly ${TIP_AMOUNT_COUNT} tip amounts`
  if (amounts.some(a => !ALLOWED_TIP_AMOUNTS.includes(a))) return 'Pick amounts from the list'
  if (new Set(amounts).size !== amounts.length) return 'Tip amounts must be different from each other'
  return null
}

// The device is still sent effect1 to effect6. The name is what people see in the dropdown; the description says what the light does.
export const LIGHT_EFFECTS: { value: string; label: string; description: string }[] = [
  { value: 'effect1', label: 'Emerald Rise', description: 'Green lights up at the base and spreads upward into a bright mint-white glow with a hint of violet at the top.' },
  { value: 'effect2', label: 'Neon Pulse', description: 'A bright white-violet flash gives way to quick pulses of hot pink and purple.' },
  { value: 'effect3', label: 'Solar Flare', description: 'The device warms from red-orange to amber, then fills with bright yellow.' },
  { value: 'effect4', label: 'Color Flip', description: 'An icy cyan glow brightens toward white, then abruptly switches to vivid magenta.' },
  { value: 'effect5', label: 'Aqua Bloom', description: 'A soft green glow gradually brightens into a full turquoise glow, with green still visible around the top.' },
  { value: 'effect6', label: 'Spectrum Rush', description: 'A red-orange flash moves quickly through hot pink and violet before landing on deep blue.' },
]

/** The description of an effect, for showing under or beside its name */
export const lightEffectDescription = (value: string): string => LIGHT_EFFECTS.find(effect => effect.value === value)?.description ?? ''

// The kinds of unit. Prototype 3 (the default, and every device that has no model) has the six lights and three sounds above.
// Prototype 1 is the Wi-Fi unit: three lights and one fixed sound, so the six amounts share the lights in pairs (1, 1, 2, 2, 3, 3).
export type DeviceModel = 'prototype1' | 'prototype3'
export const DEVICE_MODELS: { value: DeviceModel; label: string }[] = [
  { value: 'prototype3', label: 'Prototype 3 (6 lights, 3 sounds)' },
  { value: 'prototype1', label: 'Prototype 1 (3 lights, 1 sound)' },
]
export const normalizeModel = (model?: string | null): DeviceModel => (model === 'prototype1' ? 'prototype1' : 'prototype3')
export const lightEffectCount = (model?: string | null): number => (normalizeModel(model) === 'prototype1' ? 3 : LIGHT_EFFECTS.length)
// What a Prototype 1 calls its three lights (the same effect1 to effect3 the device is sent)
const PROTOTYPE1_EFFECTS: { value: string; label: string; description: string }[] = [
  { value: 'effect1', label: 'Flash', description: '' },
  { value: 'effect2', label: 'Swirl', description: '' },
  { value: 'effect3', label: 'Breathing', description: '' },
]
/** The lights this unit can play, with the names it uses */
export const lightEffectsFor = (model?: string | null) => (normalizeModel(model) === 'prototype1' ? PROTOTYPE1_EFFECTS : LIGHT_EFFECTS)
/** What a light does, under its name on this unit (empty when there is nothing to say) */
export const lightEffectDescriptionFor = (model: string | null | undefined, value: string): string =>
  lightEffectsFor(model).find(effect => effect.value === value)?.description ?? ''
/** Whether the performer can choose a tone and volume (Prototype 1 has one fixed sound) */
export const hasSoundChoice = (model?: string | null): boolean => normalizeModel(model) !== 'prototype1'
/** An effect the unit does not have becomes its last one */
export const clampEffect = (model: string | null | undefined, effect: string): string => {
  const n = Number(effect.replace('effect', ''))
  const max = lightEffectCount(model)
  return Number.isFinite(n) && n > max ? `effect${max}` : effect
}
/** The default lights for these amounts on this unit: one per position, or in pairs (1,1,2,2,3,3) on a Prototype 1 */
export const defaultEffectConfigForModel = (amounts: number[], model?: string | null): Record<string, string> =>
  normalizeModel(model) === 'prototype1'
    ? Object.fromEntries(amounts.map((amount, i) => [amount.toString(), `effect${Math.min(Math.floor(i / 2) + 1, 3)}`]))
    : defaultEffectConfigFor(amounts)
/** A saved configuration shown for this unit: never customised means its default, otherwise its choices with missing lights replaced */
export const effectConfigForModel = (stored: string | null | undefined, amounts: number[], model?: string | null): Record<string, string> => {
  let parsed: Record<string, string> = {}
  try {
    if (stored) parsed = JSON.parse(stored)
  } catch {
    parsed = {}
  }
  const normalized = normalizeEffectConfig(parsed, amounts)
  if (normalizeModel(model) !== 'prototype1') return normalized
  const untouched = Object.keys(parsed).length === 0 || OLD_DEFAULT_PATTERNS.some(pattern => sameMap(parsed, pattern))
  if (untouched) return defaultEffectConfigForModel(amounts, model)
  return Object.fromEntries(Object.entries(normalized).map(([amount, effect]) => [amount, clampEffect(model, effect)]))
}

export const SOUND_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: 'Cash Register' },
  { value: 2, label: 'Ripple' },
  { value: 3, label: 'Spark' },
]

export const VOLUME_OPTIONS: { value: string; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export const DEFAULT_SOUND_ID = 1
export const DEFAULT_SOUND_VOLUME = 'low'

// One light per position, smallest amount to largest: Emerald Rise, Neon Pulse, Solar Flare, Color Flip, Aqua Bloom, Spectrum Rush.
// The light belongs to the position, not to the dollar value.
export const EFFECT_BY_POSITION = LIGHT_EFFECTS.map(effect => effect.value)

export const defaultEffectConfigFor = (amounts: number[]): Record<string, string> =>
  Object.fromEntries(amounts.map((amount, i) => [amount.toString(), EFFECT_BY_POSITION[Math.min(i, EFFECT_BY_POSITION.length - 1)]]))

export const DEFAULT_EFFECT_CONFIG: Record<string, string> = defaultEffectConfigFor(DEFAULT_TIP_AMOUNTS)

// The settings every device had before the six-effect default (two amounts per effect). A device still exactly on this
// (or on the older key "1") was never customised, so it moves to the new default.
const OLD_DEFAULT_PATTERNS: Record<string, string>[] = [
  { '2': 'effect1', '5': 'effect1', '10': 'effect2', '20': 'effect2', '50': 'effect3', '100': 'effect3' },
  { '1': 'effect1', '5': 'effect1', '10': 'effect2', '20': 'effect2', '50': 'effect3', '100': 'effect3' },
]

const sameMap = (a: Record<string, string>, b: Record<string, string>) => {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key])
}

// Effect for a tip amount: the exact setting, else the nearest lower amount that has a setting
// (matches the backend), else the first effect.
export const effectForAmount = (config: Record<string, string>, amount: number): string => {
  if (config[amount.toString()]) return config[amount.toString()]
  const lower = Object.keys(config)
    .map(Number)
    .filter(n => Number.isFinite(n) && n <= amount)
    .sort((a, b) => b - a)[0]
  if (lower !== undefined) return config[lower.toString()]
  return 'effect1'
}

// One explicit effect per current tip amount; drops settings for amounts the performer no longer offers
export const buildEffectConfig = (config: Record<string, string>, amounts: number[]): Record<string, string> =>
  Object.fromEntries(amounts.map(amount => [amount.toString(), effectForAmount(config, amount)]))

// A device that was never customised gets the six-effect default for the performer's amounts; anything the performer
// changed is kept. (The old key "1" is carried over to "2" because $2 is the minimum tip.)
export const normalizeEffectConfig = (config: Record<string, string>, amounts: number[] = DEFAULT_TIP_AMOUNTS): Record<string, string> => {
  if (Object.keys(config).length === 0 || OLD_DEFAULT_PATTERNS.some(pattern => sameMap(config, pattern))) {
    return defaultEffectConfigFor(amounts)
  }
  const normalized = { ...config }
  if (normalized['2'] === undefined && normalized['1'] !== undefined) {
    normalized['2'] = normalized['1']
  }
  delete normalized['1']
  return normalized
}

// The performer changed their amounts: each position keeps the light it had, now keyed by its new amount
// (mirrors the server, which saves the same result for the performer's devices)
export const remapEffectConfigByPosition = (config: Record<string, string>, oldAmounts: number[], newAmounts: number[]): Record<string, string> => {
  const current = normalizeEffectConfig(config, oldAmounts)
  return Object.fromEntries(newAmounts.map((amount, i) => [amount.toString(), effectForAmount(current, i < oldAmounts.length ? oldAmounts[i] : amount)]))
}
