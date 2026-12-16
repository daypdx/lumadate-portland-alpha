import { expect, it } from 'vitest'
import {
  sample,
  portland,
  venues,
  budgets,
  durations,
  ideas,
  modify,
  fits,
  replaceStop,
  unpack,
  total,
  invite,
  route,
  heading,
  activeDate,
  type Preferences,
} from './evening'

it('handles local dates around midnight in Portland, not the viewer time zone', () => {
  const now = new Date('2026-12-18T01:12:00Z')
  expect(portland(now)).toEqual({ day: '2026-12-17', minute: 1032 })
  expect(sample(now).day).toBe('2026-12-18')
  expect(activeDate({ ...sample(), day: '2026-12-17' }, now)).toBe(false)
  expect(activeDate(sample(now), now)).toBe(true)
})
it('skips the park without moving dinner or disclosing costs', () => {
  const plan = sample()
  const rain = modify(plan, 'indoors')!
  expect(rain.stops).toEqual(['powells', 'piazza'])
  expect(rain.offsets).toEqual([0, 80])
  expect(rain.mood).toBe('inside')
  expect(invite(rain)).toContain('Piazza Italia')
  expect(invite(rain)).not.toMatch(/Jamison|\$|budget/i)
  expect(route(plan).searchParams.get('waypoints')).toContain('Jamison')
  expect(route(rain).searchParams.has('waypoints')).toBe(false)
  expect(modify({ ...plan, start: 1140 }, 'later')).toBeNull()
  expect(total(modify(plan, 'less')!)).toBeLessThan(total(plan))
  expect(modify(rain, 'less')).toBeNull()
  expect(replaceStop(plan, 1).some((p) => p.stops[1] === 'tanner')).toBe(true)
  expect(venues.phuket.id).toBe('phuket-cafe-nw-23rd-place')
})
it('rejects malformed, stale, over-budget, or ambiguous stored plans', () => {
  const p = sample()
  expect(unpack(p)).toEqual(p)
  for (const change of [
    { day: '2026-02-30' },
    { stops: ['__proto__', 'piazza'] },
    { stops: ['powells', 'powells', 'piazza'] },
    { offsets: [0, 20, 20] },
    { area: 'nw' },
    { budget: 40 },
    { start: 1440 },
    { mood: 'inside' },
    { stops: [{}, 3, 4] },
    { stops: ['powells', 'jamison', 'unknown'] },
    { day: '1234-34-56' },
    { offsets: 1 },
  ])
    expect(unpack({ ...p, ...change })).toBeNull()
  expect(unpack({ ...p, personal: 'private' })).toEqual(p)
})
it('does not offer dinner in the morning and evaluates the actual meal time', () => {
  const dinner: Preferences = { ...sample(), mood: 'dinner', start: 540 }
  expect(ideas(dinner)).toEqual([])
  const early = ideas({ ...dinner, start: 960 })
  expect(early.length).toBeGreaterThan(0)
  for (const p of early) {
    const meal = p.stops.findIndex((id) => venues[id].kind === 'dinner')
    expect(p.start + p.offsets[meal]).toBeGreaterThanOrEqual(17 * 60)
  }
})
it('checks ideas, swaps and quick adjustments against the same constraints', () => {
  let count = 0
  for (const area of ['pearl', 'nw'] as const)
    for (const mood of ['any', 'dinner', 'walk', 'inside'] as const)
      for (const budget of budgets)
        for (const length of durations)
          for (const start of [540, 900, 1020, 1140]) {
            const spec: Preferences = { day: '2030-09-06', area, mood, budget, length, start }
            const plans = ideas(spec)
            count++
            if (budget === 40 && mood === 'dinner') expect(plans).toEqual([])
            for (const p of plans) {
              expect(p).toMatchObject(spec)
              expect(fits(p)).toBe(true)
              const changes = [
                modify(p, 'indoors'),
                modify(p, 'later'),
                modify(p, 'less'),
                ...p.stops.flatMap((_, i) => replaceStop(p, i)),
              ]
              for (const q of changes) {
                if (!q) continue
                if (
                  !fits(q) ||
                  q.budget !== budget ||
                  q.area !== area ||
                  total(q) > budget ||
                  q.stops.some((s) => venues[s].area !== area) ||
                  heading(q).includes('undefined')
                )
                  throw Error(JSON.stringify({ p, q }))
                if (q.mood === 'inside' && q.stops.some((s) => venues[s].kind === 'leaf'))
                  throw Error('outdoor stop')
              }
            }
          }
  expect(count).toBe(512)
})
