/** Tips kept, shared equally and rounded DOWN to the cent (so the shares never add up to more than was kept). Null without a valid headcount. */
export function sharePerPerson(kept: number, people: number | null | undefined): number | null {
  if (!people || people < 1 || !Number.isFinite(kept)) return null
  return Math.floor((kept / people) * 100 + 1e-9) / 100
}
