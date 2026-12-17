import { useState } from 'react'
import {
  activeDate,
  areas,
  date,
  duration,
  heading,
  ideas,
  keyFor,
  sample,
  time,
  total,
  venues,
  type Plan,
  type Stop,
} from './evening'
import { PlanIcon as Icon } from './PlanIcon'

export type Print = 'pearl' | 'coffee' | 'grove' | 'supper' | 'sushi' | 'cake'
export function printFor(stops: Stop[]): Print {
  if (stops.includes('mio') || stops.includes('fish')) return 'sushi'
  if (stops.includes('haydn')) return 'cake'
  if (stops.some((s) => venues[s].kind === 'mug')) return 'coffee'
  if (stops.includes('powells') && stops.includes('piazza')) return 'pearl'
  if (stops.some((s) => venues[s].kind === 'dinner')) return 'supper'
  if (stops.some((s) => venues[s].kind === 'leaf')) return 'grove'
  return 'pearl'
}
export function imageFor(stops: Stop[]) {
  return import.meta.env.BASE_URL + 'prints/' + printFor(stops) + '.webp'
}

const collections: { stops: Stop[]; start: number; length: number; note: string }[] = [
  {
    stops: ['caseStudy', 'wallace'],
    start: 600,
    length: 90,
    note: 'Take your coffee to the park and find a bench for two.',
  },
  {
    stops: ['mio', 'haydn'],
    start: 1050,
    length: 150,
    note: 'Trade a sushi roll for a forkful of dessert on NW 23rd.',
  },
  {
    stops: ['tanner', 'powells'],
    start: 840,
    length: 120,
    note: 'Loop the pond, then find a book for each other without buying it.',
  },
  {
    stops: ['powells', 'arden'],
    start: 1020,
    length: 180,
    note: 'Pick a cookbook off the shelf. Talk about the first recipe you’d try over dinner.',
  },
  {
    stops: ['prince', 'haydn'],
    start: 780,
    length: 90,
    note: 'A table for two, two cups and one very good slice of cake.',
  },
  {
    stops: ['powells', 'jamison', 'piazza'],
    start: 1020,
    length: 150,
    note: 'Browse the stacks, stroll by the fountain and end the evening over pasta.',
  },
]
const filters = ['All ideas', 'Under $40', 'Indoors', 'Dinner', 'Outdoors'] as const
function matches(plan: Plan, filter: (typeof filters)[number]) {
  const kinds = plan.stops.map((s) => venues[s].kind)
  switch (filter) {
    case 'Under $40':
      return total(plan) < 40
    case 'Indoors':
      return !kinds.includes('leaf')
    case 'Dinner':
      return kinds.includes('dinner')
    case 'Outdoors':
      return kinds.includes('leaf')
    default:
      return true
  }
}
// These are editorial starting points. Show the new time, cost and places before accepting a change.
function collection(day: string) {
  return collections.flatMap(({ stops, start, length, note }) => {
    const p = { day, start, length, area: venues[stops[0]].area, mood: 'any' as const, budget: 150 }
    const found = ideas(p).find((q) => q.stops.join() === stops.join())
    if (!found) return []
    const budget = total(found) <= 40 ? 40 : total(found) <= 70 ? 70 : total(found) <= 100 ? 100 : 150
    const plan = { ...found, budget, day: activeDate(found) ? day : sample().day }
    return [{ plan, note }]
  })
}
export function Guide({
  current,
  review,
  goBack,
}: {
  current: Plan
  goBack: () => void
  review: (p: Plan, note: string) => void
}) {
  const [filter, choose] = useState<(typeof filters)[number]>('All ideas')
  const list = collection(current.day).filter(({ plan }) => matches(plan, filter))
  return (
    <section id="discover" aria-labelledby="exploreTitle">
      <div className="browse">
        <h2 id="exploreTitle" tabIndex={-1}>
          Portland <em>for two</em>
        </h2>
        <div className="filters" role="group" aria-label="Filter date ideas">
          {filters.map((f) => (
            <button key={f} aria-pressed={f === filter} onClick={() => choose(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <p className="sr" aria-live="polite">
        {list.length} date ideas
      </p>
      <div className="prints">
        {list.map(({ plan: q, note }) => {
          const title = heading(q)
          const isCurrent = keyFor(q) === keyFor(current)
          const price = total(q) ? `Est. $${total(q)} for two` : 'No purchase planned'
          const dateChange = q.day !== current.day ? `${date(q)} · ` : ''
          const meta = `${areas[q.area]} · ${dateChange}${time(q.start)} · ${duration(q.length)}`
          return (
            <article key={title}>
              <button
                aria-label={`${isCurrent ? 'Current plan:' : 'Preview'} ${title}, ${meta}, ${price}`}
                onClick={() => (isCurrent ? goBack() : review(q, note))}
              >
                <span className="picture">
                  <img src={imageFor(q.stops)} alt="" width="480" height="360" loading="lazy" />
                  <span>{isCurrent ? 'Current plan' : price}</span>
                </span>
                <span className="print-meta">{meta}</span>
                <span className="print-title">
                  {title} <Icon name="arrow" size={22} />
                </span>
                <span className="copy">{note}</span>
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
