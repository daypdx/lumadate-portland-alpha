import { recommendablePortlandVenues } from './data/portlandVenues'

export const areas = { pearl: 'Pearl District', nw: 'Northwest' }
export const moods = {
  any: 'Open to ideas',
  dinner: 'Dinner together',
  walk: 'A walk outside',
  inside: 'Indoors only',
}
export const budgets = [40, 70, 100, 150]
export const durations = [90, 120, 150, 180]
export const starts = Array.from({ length: 21 }, (_, i) => 540 + i * 30)
type Kind = 'book' | 'leaf' | 'dinner' | 'cake' | 'mug'
// Editorial estimates for two, not quoted prices. Stable keys, not catalog array indices.
function place(
  id: string,
  area: keyof typeof areas,
  kind: Kind,
  cost: number,
  description: string,
  tip: string,
) {
  const v = recommendablePortlandVenues.find((entry) => entry.id === id)
  if (!v?.address || !v.websiteUrl) throw new Error('Incomplete public venue: ' + id)
  return {
    id,
    area,
    kind,
    cost,
    description,
    tip,
    name: v.name.split(' — ')[0],
    address: v.address,
    site: v.websiteUrl,
    map: v.mapsUrl,
  }
}
export const venues = {
  powells: place(
    'powells-city-of-books-pearl',
    'pearl',
    'book',
    0,
    'Browse the stacks',
    'Meet by the main entrance. Each pick a book you’d give the other person and compare over dinner.',
  ),
  jamison: place(
    'jamison-square-pearl',
    'pearl',
    'leaf',
    0,
    'A stroll by the fountain',
    'Take a lap of the square. If it’s cold or wet, skip the walk and give yourselves longer at the next stop.',
  ),
  piazza: place(
    'piazza-italia-pearl',
    'pearl',
    'dinner',
    78,
    'A slow Italian dinner',
    'Settle in over pasta. Check the dinner hours and ask about a table before heading over.',
  ),
  tanner: place(
    'tanner-springs-park-pearl',
    'pearl',
    'leaf',
    0,
    'Walk by the pond',
    'Take a quiet loop by the water. Check park hours, daylight and the weather first.',
  ),
  farmhouse: place(
    'farmhouse-kitchen-thai-pearl',
    'pearl',
    'dinner',
    92,
    'Thai plates to share',
    'Share a couple of dishes. Check hours and ask about a table first.',
  ),
  arden: place(
    'arden-pearl-district',
    'pearl',
    'dinner',
    135,
    'Dinner in the Pearl',
    'Check the current menu and reservation options before you go.',
  ),
  andina: place(
    'andina-pearl-district',
    'pearl',
    'dinner',
    109,
    'Peruvian plates to share',
    'Choose a few dishes together. Confirm service times first.',
  ),
  wallace: place(
    'wallace-park-nw',
    'nw',
    'leaf',
    0,
    'A walk through the park',
    'Meet at the public entrance. Check daylight, weather and park hours before you go.',
  ),
  mio: place(
    'mio-sushi-nw-23rd',
    'nw',
    'dinner',
    64,
    'Sushi on NW 23rd',
    'Pick a roll for each other. Check hours and wait times.',
  ),
  haydn: place(
    'papa-haydn-northwest',
    'nw',
    'cake',
    24,
    'Dessert for two',
    'Split a slice or pick two desserts. Verify the café hours.',
  ),
  caseStudy: place(
    'case-study-coffee-nw-23rd',
    'nw',
    'mug',
    18,
    'Coffee and conversation',
    'Start with coffee and see how long you feel like staying. Check the closing time.',
  ),
  prince: place(
    'prince-coffee-northwest',
    'nw',
    'mug',
    18,
    'Meet for coffee',
    'Find a table for two. Confirm the café is still open at your planned time.',
  ),
  phuket: place(
    'phuket-cafe-nw-23rd-place',
    'nw',
    'dinner',
    85,
    'A Thai dinner',
    'Check the current dinner menu and booking policy.',
  ),
  fish: place(
    'fish-and-rice-westover',
    'nw',
    'dinner',
    56,
    'Sushi in Northwest',
    'Check the current dine-in hours and menu before you set out.',
  ),
  jack: place(
    'st-jack-nw-23rd',
    'nw',
    'dinner',
    140,
    'French bistro dinner',
    'Check availability for dinner and review the menu first.',
  ),
}
export type Stop = keyof typeof venues
export type Preferences = {
  day: string
  area: keyof typeof areas
  start: number
  length: number
  budget: number
  mood: keyof typeof moods
}
export type Plan = Preferences & { stops: Stop[]; offsets: number[] }
export const total = (p: Plan) => p.stops.reduce((s, id) => s + venues[id].cost, 0)
export const time = (m: number) =>
  `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`
export const duration = (m: number) => (m % 60 ? `${Math.floor(m / 60)}h 30m` : `${m / 60} hours`)
export function date(p: Preferences, long = false) {
  return new Date(p.day + 'T12:00:00Z').toLocaleDateString('en-US', {
    weekday: long ? 'long' : 'short',
    month: long ? 'long' : 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
export function portland(now = new Date()) {
  const fields = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((v) => [v.type, v.value]),
  )
  return {
    day: `${fields.year}-${fields.month}-${fields.day}`,
    minute: Number(fields.hour) * 60 + Number(fields.minute),
  }
}
export function sample(now = new Date()): Plan {
  const day = new Date(portland(now).day + 'T12:00:00Z')
  day.setUTCDate(day.getUTCDate() + ((5 - day.getUTCDay() + 7) % 7 || 7))
  return {
    day: day.toISOString().slice(0, 10),
    area: 'pearl',
    start: 1020,
    length: 150,
    budget: 100,
    mood: 'any',
    stops: ['powells', 'jamison', 'piazza'],
    offsets: [0, 50, 80],
  }
}
const combinations: Record<Preferences['area'], Stop[][]> = {
  pearl: [
    ['powells', 'jamison', 'piazza'],
    ['powells', 'farmhouse'],
    ['powells', 'tanner'],
    ['powells', 'piazza'],
    ['powells', 'jamison', 'farmhouse'],
    ['jamison', 'andina'],
    ['powells', 'arden'],
    ['tanner', 'powells'],
    ['jamison', 'piazza'],
    ['powells', 'jamison'],
  ],
  nw: [
    ['wallace', 'mio', 'haydn'],
    ['caseStudy', 'wallace'],
    ['mio', 'haydn'],
    ['prince', 'haydn'],
    ['caseStudy', 'fish'],
    ['wallace', 'fish'],
    ['prince', 'wallace'],
    ['wallace', 'phuket'],
    ['caseStudy', 'haydn'],
    ['prince', 'mio'],
    ['wallace', 'jack'],
  ],
}
function validDay(day: string) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const d = new Date(day + 'T12:00:00Z')
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === day
}
export function activeDate(p: Preferences, now = new Date()) {
  const today = portland(now)
  return validDay(p.day) && (p.day > today.day || (p.day === today.day && p.start > today.minute))
}
export const at = (p: Plan, i: number) => time(p.start + p.offsets[i])
export const names = (p: Plan) => p.stops.map((id) => venues[id].name)
export const cost = (p: Plan) => (total(p) ? `~$${total(p)} for two` : '$0 planned')
const has = (p: Plan, kind: Kind) => p.stops.some((id) => venues[id].kind === kind)
export function heading(p: Plan) {
  const parts: Record<Stop, string> = {
    powells: 'books',
    jamison: 'a stroll',
    tanner: 'a walk',
    wallace: 'a walk',
    piazza: 'pasta',
    farmhouse: 'Thai',
    arden: 'dinner',
    andina: 'Peruvian plates',
    mio: 'sushi',
    fish: 'sushi',
    haydn: 'dessert',
    caseStudy: 'coffee',
    prince: 'coffee',
    phuket: 'Thai',
    jack: 'dinner',
  }
  const keyStops =
    p.stops.length === 3 && has(p, 'leaf') ? p.stops.filter((id) => venues[id].kind !== 'leaf') : p.stops
  const first = parts[keyStops[0]]
  return first[0].toUpperCase() + first.slice(1) + ' & ' + parts[keyStops[keyStops.length - 1]]
}
export function fits(p: Plan) {
  if (
    !validDay(p.day) ||
    typeof p.area !== 'string' ||
    !Object.hasOwn(areas, p.area) ||
    typeof p.mood !== 'string' ||
    !Object.hasOwn(moods, p.mood) ||
    !durations.includes(p.length) ||
    !starts.includes(p.start) ||
    !budgets.includes(p.budget) ||
    p.start + p.length > 1380
  )
    return false
  if (
    !Array.isArray(p.stops) ||
    ![2, 3].includes(p.stops.length) ||
    (p.stops.length === 3 && p.length < 150) ||
    new Set(p.stops).size !== p.stops.length ||
    !p.stops.every(
      (id) => typeof id === 'string' && Object.hasOwn(venues, id) && venues[id].area === p.area,
    )
  )
    return false
  if (
    !Array.isArray(p.offsets) ||
    p.offsets.length !== p.stops.length ||
    p.offsets[0] !== 0 ||
    !p.offsets.every(
      (v, i) => Number.isInteger(v) && v >= 0 && v < p.length && (i === 0 || v > p.offsets[i - 1]),
    )
  )
    return false
  return (
    total(p) <= p.budget &&
    // An editorial dinner window, not a claim about a venue's opening hours.
    p.stops.every((id, i) => venues[id].kind !== 'dinner' || p.start + p.offsets[i] >= 17 * 60) &&
    (p.mood !== 'dinner' || has(p, 'dinner')) &&
    (p.mood !== 'walk' || has(p, 'leaf')) &&
    (p.mood !== 'inside' || !has(p, 'leaf'))
  )
}
// Storage is untrusted. Never hydrate URLs, display strings, or extra fields from it.
export function unpack(data: unknown): Plan | null {
  if (!data || typeof data !== 'object' || !fits(data as Plan)) return null
  const { day, area, start, length, budget, mood, stops, offsets } = data as Plan
  return { day, area, start, length, budget, mood, stops, offsets }
}
export const keyFor = (p: Plan) =>
  JSON.stringify([p.day, p.area, p.start, p.length, p.budget, p.mood, p.stops, p.offsets])
export function ideas(p: Preferences): Plan[] {
  function score(q: Plan) {
    return (
      (has(q, 'dinner') === q.start >= 960 ? 5 : 0) +
      (q.stops.length === 3 ? 2 : 0) +
      (!has(q, 'leaf') && q.start >= 1110 ? 1 : 0)
    )
  }
  return combinations[p.area]
    .map((stops) => ({
      ...p,
      stops,
      offsets:
        stops.length === 3
          ? [0, Math.round(p.length / 15) * 5, Math.round((p.length * 0.53) / 5) * 5]
          : [0, Math.round((p.length * 0.42) / 5) * 5],
    }))
    .filter(fits)
    .sort((a, b) => score(b) - score(a))
}
export function replaceStop(p: Plan, k: number): Plan[] {
  const before = venues[p.stops[k]]
  return (Object.keys(venues) as Stop[])
    .filter(
      (id) =>
        !p.stops.includes(id) &&
        (venues[id].kind === 'dinner') === (before.kind === 'dinner') &&
        !p.stops.some((old, i) => i !== k && venues[old].kind === venues[id].kind),
    )
    .map((id) => ({ ...p, stops: p.stops.map((old, i) => (i === k ? id : old)) }))
    .filter(fits)
}
export type Quick = 'indoors' | 'less' | 'later'
export function modify(p: Plan, kind: Quick): Plan | null {
  if (kind === 'later') {
    const later = { ...p, start: p.start + 30 }
    return fits(later) ? later : null
  }
  if (kind === 'less')
    return (
      ideas(p)
        .filter((q) => total(q) < total(p))
        .sort((a, b) => total(a) - total(b))[0] ?? null
    )
  const i = p.stops.findIndex((id) => venues[id].kind === 'leaf')
  if (i === -1) return null
  const inside: Plan = { ...p, mood: 'inside' }
  if (p.stops.length === 3) {
    const drop = {
      ...inside,
      stops: p.stops.filter((_, k) => k !== i),
      offsets: p.offsets.filter((_, k) => k !== Math.max(i, 1)),
    }
    if (fits(drop)) return drop
  }
  const replacement = replaceStop(inside, i).find((q) => venues[q.stops[0]].kind !== 'dinner')
  return (
    replacement ??
    ideas(inside).find((q) => q.stops.includes(p.stops[1 - i])) ??
    ideas(inside)[0] ??
    null
  )
}
export function route(p: Plan) {
  const stops = p.stops.map((id) => `${venues[id].name}, ${venues[id].address}`)
  const url = new URL('https://www.google.com/maps/dir/')
  url.search = new URLSearchParams({
    api: '1',
    origin: stops[0],
    destination: stops[stops.length - 1],
    travelmode: 'walking',
  }).toString()
  if (stops.length > 2) url.searchParams.set('waypoints', stops.slice(1, -1).join('|'))
  return url
}
export function invite(p: Plan) {
  const [first, second, last] = names(p)
  return `Want to meet at ${first} on ${date(p, true)} at ${time(p.start)}? We could ${last ? `stop by ${second} and then head to ${last}` : `head to ${second} after that`}. I’ll check the details first.`
}
