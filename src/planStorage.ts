import { keyFor, unpack, type Plan } from './evening'

// Do not overwrite the full planner's saved itineraries, or import prototype data.
export const quickKey = 'lumadate.portland.plans.v1'
function readPlans(): Plan[] {
  const values: unknown = JSON.parse(localStorage.getItem(quickKey) ?? '[]')
  if (!Array.isArray(values)) throw new Error('Invalid bookmark list')
  const plans = values.map(unpack).filter((p): p is Plan => p !== null)
  return [...new Map(plans.map((p) => [keyFor(p), p])).values()]
}
export function bookmarks(): Plan[] {
  try {
    return readPlans()
  } catch {
    return []
  }
}
// Re-read after consent so a save in another tab is never treated as a removal.
export function changeBookmark(target: Plan, action: 'save' | 'remove'): Plan[] | null {
  try {
    const current = readPlans()
    const others = current.filter((p) => keyFor(p) !== keyFor(target))
    const exists = others.length !== current.length
    if (exists === (action === 'save')) return current
    const plans = action === 'save' ? [target, ...others] : others
    if (!plans.length) localStorage.removeItem(quickKey)
    else localStorage.setItem(quickKey, JSON.stringify(plans))
    return plans
  } catch {
    return null
  }
}
