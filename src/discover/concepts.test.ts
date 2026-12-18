import { expect, it } from 'vitest'
import { concepts, independents, profiles } from './concepts'

const categories = [
  'books',
  'records',
  'art',
  'games',
  'park',
  'coffee',
  'food',
  'dessert',
  'film',
  'performance',
  'shop',
]

it('offers exactly 48 distinct date ideas', () => {
  expect(concepts).toHaveLength(48)
  for (const field of ['id', 'title', 'prompt'] as const) {
    const values = concepts.map((idea) => idea[field].trim().toLowerCase())
    expect(values).not.toContain('')
    expect(new Set(values).size, field).toBe(concepts.length)
  }
})

it('provides at least three choices for each of the eleven main categories', () => {
  expect(new Set(concepts.map((idea) => idea.category))).toEqual(new Set(categories))
  for (const category of categories) {
    expect(
      concepts.filter((idea) => idea.category === category).length,
      category,
    ).toBeGreaterThanOrEqual(3)
  }
})

it('fits the planner’s five-minute slots between 20 and 60 minutes', () => {
  for (const { id, minutes } of concepts) {
    expect(minutes, id).toBeGreaterThanOrEqual(20)
    expect(minutes, id).toBeLessThanOrEqual(60)
    expect(minutes % 5, id).toBe(0)
  }
})

it('gives each discovery area its own name and hint', () => {
  expect(Object.keys(profiles).sort()).toEqual(['alberta', 'hawthorne', 'parks', 'pearl'])
  for (const field of ['name', 'hint'] as const) {
    const values = Object.values(profiles).map((profile) => profile[field].trim())
    expect(values).not.toContain('')
    expect(new Set(values).size).toBe(values.length)
  }
})

it('pairs exact district names with unambiguous, sourced independent operators', () => {
  const key = (area: string, name: string) =>
    `${area}:${name
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')}`
  const matches = new Set<string>()
  for (const { area, name, aliases, reason, url } of independents) {
    expect(['hawthorne', 'pearl', 'alberta']).toContain(area)
    expect(new URL(url).protocol).toBe('https:')
    expect(reason.trim()).not.toBe('')
    for (const label of [name, ...aliases]) {
      const id = key(area, label)
      expect(id).not.toBe(`${area}:`)
      expect(matches.has(id), id).toBe(false)
      matches.add(id)
    }
  }
  const examples = {
    hawthorne: ['Jackpot Records', "Powell's Books on Hawthorne"],
    pearl: ["Powell's City of Books", 'Blackfish Gallery'],
    alberta: ['Green Bean Books', 'Tin Shed'],
  }
  for (const [area, names] of Object.entries(examples)) {
    expect(independents.filter((business) => business.area === area).length).toBeGreaterThanOrEqual(
      2,
    )
    for (const name of names) expect(matches.has(key(area, name)), name).toBe(true)
  }
  expect(matches.has(key('pearl', 'Powell’s Books on Hawthorne'))).toBe(false)
  expect(matches.has(key('hawthorne', 'Powell’s'))).toBe(false)
})
