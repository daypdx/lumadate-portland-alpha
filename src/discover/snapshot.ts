import { portland } from '../evening'
import { windowAt, type Place, type Trip, type Leg } from './engine'
import snapshotURL from './districts.json?url'

export { snapshotURL }
export const budgets = [0, 25, 40, 50, 60, 70, 80, 100, 120, 150, 200]
export const starts = Array.from({ length: 23 }, (_, i) => 540 + i * 30)
export const walks = [0, 5, 10, 15, 20, 25]
export type Discovery = { places: Place[]; metres: (number | null)[][] }
export type Report = {
  warnings: string[]
  lines: string[]
  checked: string
  blocked: boolean
  uncertain: boolean
}
type Dataset = { districts: Record<string, Discovery> }
export const stamp = (value: string) =>
  new Date(value).toLocaleString('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
function validDay(day: string) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const d = new Date(day + 'T12:00:00Z')
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === day
}
export function unsafe(url: string) {
  try {
    const u = new URL(url)
    return u.protocol !== 'https:' || !!u.username || !!u.password
  } catch {
    return true
  }
}
export function clockOK(b: { day: string; start: number; length: number }, now = new Date()) {
  const today = portland(now)
  return (
    validDay(b.day) &&
    (b.day > today.day || (b.day === today.day && b.start > today.minute)) &&
    b.start + b.length <= 1440 &&
    Date.parse(b.day) - Date.parse(today.day) <= 30 * 86400000
  )
}

// A single versioned static asset for every search. Never send the date, area or preferences.
let data: Dataset | undefined
export async function search(area: string): Promise<Discovery> {
  if (!data) {
    const response = await fetch(snapshotURL, {
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    })
    if (!response.ok) throw Error('Snapshot unavailable')
    const incoming: Dataset = await response.json()
    if (!incoming?.districts?.[area]?.places?.length) throw Error('Invalid snapshot')
    data = incoming
  }
  const section = data.districts[area]
  if (!section?.places?.length) throw Error('Unknown area')
  return section
}

// Indices follow the places array. Never substitute straight-line distance for a missing path.
export function routing(section: Discovery, pairs: string[][]): (Leg | null)[] {
  const ids = new Map(section.places.map((p, i) => [p.id, i]))
  return pairs.map(([from, to]) => {
    const a = ids.get(from),
      b = ids.get(to)
    if (a === undefined || b === undefined) return null
    const metres = section.metres[a]?.[b]
    return typeof metres === 'number' && Number.isFinite(metres) && metres >= 0
      ? { metres, walk: Math.ceil(metres / 76) }
      : null
  })
}
export async function recheck(t: Trip): Promise<Report> {
  const { day, area } = t.brief,
    section = await search(area)
  const report: Report = {
    checked: new Date().toISOString(),
    warnings: [
      'These are snapshot estimates, not live checks. Confirm opening times, prices and weather before you go.',
    ],
    lines: [],
    blocked: !clockOK(t.brief),
    uncertain: true,
  }
  if (report.blocked) report.lines.push('Choose a future start time within 30 days.')
  for (const stop of t.stops) {
    const p = section.places.find((x) => x.id === stop.place.id)
    if (!p) {
      report.blocked = true
      report.lines.push('Missing place. Choose another date idea.')
      continue
    }
    const regular = windowAt(p, day, stop.start, stop.end)
    if (regular === 'conflict') report.blocked = true
    report.lines.push(
      p.name +
        ' · ' +
        (regular === 'conflict'
          ? 'Conflicting hours.'
          : regular === 'fits'
            ? 'Listed hours fit. Confirm exceptions.'
            : 'Hours unconfirmed. Check directly.'),
    )
  }
  if (t.stops.length === 2) {
    const [leg] = routing(section, [t.stops.map((s) => s.place.id)])
    if (!leg || leg.walk > t.brief.walk || leg.walk + 5 > t.stops[1].start - t.stops[0].end) {
      report.blocked = true
      report.lines.push('Not enough time for the walk and buffer.')
    } else report.lines.push(`Walking estimate: ${leg.walk} min · ${leg.metres} m.`)
  }
  return report
}
