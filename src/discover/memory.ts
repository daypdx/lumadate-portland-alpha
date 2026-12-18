import { labelCode, type Variant } from './variants'
export const storageKey = 'lumadate.discovery.local.v1'
export type Choice = { id: string; category: string; key: string; variant?: Variant }
type Vote = Omit<Choice, 'key'> & { value: 1 | -1 }
export type Memory = { on: boolean; history: (Choice & { day: string })[]; votes: Vote[] }
export const blank = (): Memory => ({ on: false, history: [], votes: [] })
export const signature = (ids: string[]) => ids.slice().sort().join('::')
export function rate(m: Memory, { id, category, variant }: Choice, value: 1 | -1): Memory {
  const votes = m.votes.filter((v) => v.id !== id)
  if (!m.votes.some((v) => v.id === id && v.value === value))
    votes.unshift({ id, category, value, ...labelCode(id, variant) })
  return { ...m, votes: votes.slice(0, 48) }
}
export function remember(m: Memory, { id, category, key, variant }: Choice, day: string): Memory {
  return {
    ...m,
    history: [
      { id, category, key, day, ...labelCode(id, variant) },
      ...m.history.filter((h) => h.key !== key),
    ].slice(0, 20),
  }
}
export function affinity(m: Memory, x: Choice) {
  const exact = m.votes.find((v) => v.id === x.id)?.value ?? 0
  const taste = m.votes.reduce((n, v) => n + (v.category === x.category ? v.value * 6 : 0), 0)
  return (
    Math.max(-15, Math.min(taste, 15)) +
    exact * 35 -
    (m.history.some((v) => v.key === x.key) ? 100 : 0)
  )
}
type Reader = Pick<Storage, 'getItem'>
type Writer = Pick<Storage, 'setItem' | 'removeItem'>
const valid = (s: unknown) => typeof s === 'string' && s.length > 0 && s.length <= 350
export function readMemory(storage?: Reader): Memory {
  try {
    const txt = (storage ?? localStorage).getItem(storageKey)
    if (!txt || txt.length > 36000) return blank()
    const v = JSON.parse(txt) as Memory
    if (
      v.on !== true ||
      !Array.isArray(v.votes) ||
      !Array.isArray(v.history) ||
      v.votes.length > 48 ||
      v.history.length > 20
    )
      return blank()
    if (
      !v.votes.every((x) => valid(x.id) && valid(x.category) && [1, -1].includes(x.value)) ||
      !v.history.every(
        (x) => valid(x.key) && valid(x.id) && valid(x.category) && /^\d{4}-\d\d-\d\d$/.test(x.day),
      )
    )
      return blank()
    return {
      on: true,
      votes: v.votes.map(({ id, category, value, variant }) => ({
        id,
        category,
        value,
        ...labelCode(id, variant),
      })),
      history: v.history.map(({ id, category, day, key, variant }) => ({
        id,
        category,
        day,
        key,
        ...labelCode(id, variant),
      })),
    }
  } catch {
    return blank()
  }
}
export function update(storage: Writer | undefined, m: Memory) {
  try {
    const s = storage ?? localStorage
    if (m.on) s.setItem(storageKey, JSON.stringify(m))
    else s.removeItem(storageKey)
    return true
  } catch {
    return false
  }
}
