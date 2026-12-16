import { type FormEvent, type MouseEvent as ReactMouseEvent, useEffect, useMemo, useRef, useState } from 'react'
import plansJson from './data/datePlans.json'
import { recommendablePortlandVenues, type CuratedVenue, type CuratedVenueKind } from './data/portlandVenues'
import lumaDateEmblem from './assets/lumadate-emblem.png'
import {
  findAreaPairing,
  findVenueBackup,
  recommendCuratedVenues,
  type CuratedVenueMatch,
} from './lib/curatedVenueRecommendations'
import { mockWeatherAtArrival } from './lib/mockItinerarySignals'
import {
  composeAiItinerarySafely,
  createAiItineraryRequest,
  getAiFeatureMode,
  mockItineraryComposer,
  reasonCodesToCopy,
  type AiItineraryCandidate,
  type AiItineraryComposition,
  type AiReasonCode,
} from './ai/itineraryComposer'
import {
  conciergeSuggestions,
  interpretConciergeMessage,
  selectConciergeCandidate,
  type ConciergePlanCandidate,
  type ConciergeRequest,
} from './concierge/planConcierge'
import './App.css'

type MeetingMode = 'near_me' | 'near_them' | 'fair_midpoint' | 'neutral_public'
type EndMode = 'fixed_end' | 'flexible' | 'open_ended'
type DateStage = 'first_date' | 'early_dating' | 'established' | 'anniversary' | 'friend_date'
type MeetupStyle = 'meeting_there' | 'i_pick_up' | 'they_pick_up' | 'fair_midpoint' | 'neutral_public'
type BookingType = 'free' | 'walk_in' | 'reservation' | 'ticketed' | 'unknown'
type ProviderMode = 'external_link' | 'call' | 'copy' | 'mock_checkout' | 'mock_reservation'
type Tab = 'plan' | 'options' | 'itinerary' | 'adjust' | 'venue' | 'alerts' | 'safety'
type Sheet = 'booking' | 'reminders' | 'late' | 'safety' | 'invite' | 'saved' | 'assistant' | 'exit' | null
type EntryIntent = 'personal' | 'demo'

type ProviderAction = {
  type: string
  label: string
  url?: string
  phone?: string
  mode: ProviderMode
}

type PlanStep = {
  id: string
  timeOffsetMinutes: number
  title: string
  description: string
  canReplace: boolean
  placeId?: string
}

type Place = {
  id: string
  name: string
  category: string
  neighborhood: string
  priceLevel: string
  ratingSummary: string
  mapsLink: string
  reviewLink: string
  why: string
  warning?: string
}

export type DatePlan = {
  id: string
  title: string
  shortPitch: string
  neighborhoods: string[]
  city: string
  featuredPlaceId: string
  replaceablePlaceId?: string
  estimatedCostTotal: number
  estimatedCostLevel: 0 | 1 | 2 | 3 | 4
  estimatedDurationMinutes: number
  bookingType: BookingType
  tags: string[]
  interestKeywords: string[]
  safetyProfile: {
    publicPlace: boolean
    goodForFirstDate: boolean
    alcoholCentric: boolean
    indoor: boolean
    outdoor: boolean
  }
  itinerary: PlanStep[]
  backupOptions: string[]
  providers: ProviderAction[]
  places?: Place[]
  safetyNotes: string[]
}

export type Intake = {
  dateStage: DateStage
  startLocation: string
  startLocationPrivate: boolean
  dateArea: string
  meetingMode: MeetingMode
  meetupStyle: MeetupStyle
  dateStart: string
  endMode: EndMode
  dateEnd: string
  travelRadius: number
  transportMode: string
  budgetMode: 'total' | 'per_person'
  budgetMax: number
  foodWanted: 'yes' | 'maybe' | 'no'
  cuisineLikes: string
  dietaryLimits: string
  alcoholPreference: 'alcohol_ok' | 'no_alcohol' | 'mocktail_friendly' | 'avoid_bars'
  activityTypes: string[]
  indoorOutdoor: 'indoor' | 'outdoor' | 'either' | 'weather_safe'
  moodTypes: string[]
  energyLevel: number
  romanceLevel: number
  crowdComfort: number
  dateEnjoysText: string
  userEnjoysText: string
  firstDateSafeMode: boolean
  safetyShareEnabled: boolean
  mustAvoid: string
}

export type RankedPlan = {
  plan: DatePlan
  score: number
  reasons: string[]
  warnings: string[]
  meetArea: string
  trafficNote: string
  leaveBy: string
  crowdForecast: string
  crowdBackup: string
  areaMatch: boolean
  budgetFits: boolean
  estimatedCostHigh: number
}

export type CanonicalPlanStop = PlanStep & {
  place?: Place
}

export type CanonicalPlan = {
  planId: string
  title: string
  meetArea: string
  anchorPlace?: Place
  stops: CanonicalPlanStop[]
}

type ReminderSettings = {
  dayBefore: boolean
  twoHours: boolean
  leaveTime: boolean
  runningLate: boolean
  safetyCheck: boolean
}

type SavedItinerary = {
  id: string
  planId: string
  title: string
  meetArea: string
  venueId?: string
  venueName?: string
  stopIds: string[]
  anchorName?: string
  anchorMapsLink?: string
  savedAt: string
}

const plans = plansJson as DatePlan[]

const storageKeys = {
  intake: 'lumadate-intake',
  saved: 'lumadate-saved',
  reminders: 'lumadate-reminders',
}

const acknowledgementKey = 'lumadate-alpha-acknowledged'

export function createDefaultIntake(now = new Date()): Intake {
  const { dateStart, dateEnd } = dateWindow(now, now.getHours() >= 21 ? 1 : 0)

  return {
    dateStage: 'first_date',
    startLocation: 'Portland, OR',
    startLocationPrivate: true,
    dateArea: 'SE Portland',
    meetingMode: 'neutral_public',
    meetupStyle: 'neutral_public',
    dateStart,
    endMode: 'flexible',
    dateEnd,
    travelRadius: 10,
    transportMode: 'driving',
    budgetMode: 'total',
    budgetMax: 120,
    foodWanted: 'maybe',
    cuisineLikes: '',
    dietaryLimits: '',
    alcoholPreference: 'alcohol_ok',
    activityTypes: [],
    indoorOutdoor: 'either',
    moodTypes: [],
    energyLevel: 3,
    romanceLevel: 3,
    crowdComfort: 3,
    dateEnjoysText: '',
    userEnjoysText: '',
    firstDateSafeMode: true,
    safetyShareEnabled: true,
    mustAvoid: '',
  }
}

export function createExampleIntake(now = new Date()): Intake {
  return {
    ...createDefaultIntake(now),
    foodWanted: 'yes',
    cuisineLikes: 'Thai, pizza, coffee, dessert',
    alcoholPreference: 'mocktail_friendly',
    activityTypes: ['dinner', 'outdoors', 'scenic_walk', 'coffee', 'quiet_conversation'],
    indoorOutdoor: 'weather_safe',
    moodTypes: ['chill', 'quiet', 'romantic'],
    romanceLevel: 4,
    crowdComfort: 2,
    dateEnjoysText: 'They said they like parks, restaurants, coffee, and quiet places.',
    userEnjoysText: 'I like walkable Portland plans with good food and a relaxed park stop.',
    mustAvoid: 'long drives, crowded bars, long waits',
  }
}

const defaultIntake = createDefaultIntake()

const defaultReminders: ReminderSettings = {
  dayBefore: true,
  twoHours: true,
  leaveTime: true,
  runningLate: true,
  safetyCheck: true,
}

const moodOptions = ['chill', 'romantic', 'playful', 'adventurous', 'social', 'quiet']

const avoidOptions = ['loud bars', 'long waits', 'expensive places', 'long drives', 'crowded venues', 'outdoor weather risk']

const clueOptions = ['parks', 'restaurants', 'coffee', 'dessert', 'walkable', 'quiet corners', 'Thai food', 'pizza', 'mocktails', 'art', 'comedy', 'live music']

const budgetOptions = [
  {
    label: 'Keep it easy',
    value: 70,
    range: 'Up to $50-$70 total',
    description: 'Casual, thoughtful, low-pressure: coffee, dessert, casual bites.',
  },
  {
    label: 'Comfortable',
    value: 120,
    range: '$50-$120 total',
    description: 'Dinner or drinks plus a simple activity.',
  },
  {
    label: 'Treat night',
    value: 250,
    range: '$120-$250 total',
    description: 'Elevated spots, tickets, cocktails/mocktails, or a special moment.',
  },
] as const

const preferenceGroups = [
  {
    title: 'Food & drink',
    items: ['coffee', 'dinner', 'dessert', 'brunch', 'sushi', 'thai', 'pizza', 'mocktails', 'food_carts'],
  },
  {
    title: 'Music & entertainment',
    items: ['jazz', 'live_music', 'comedy', 'theater', 'movie', 'arcade_trivia'],
  },
  {
    title: 'Culture & activity',
    items: ['museum', 'gallery', 'bookstore', 'class', 'market'],
  },
  {
    title: 'Outdoors & movement',
    items: ['scenic_walk', 'park', 'river_walk', 'garden', 'viewpoint'],
  },
  {
    title: 'Date mood',
    items: ['quiet', 'lively', 'romantic', 'adventurous', 'photo_worthy', 'sober_friendly'],
  },
  {
    title: 'Low-key / comfort',
    items: ['quiet_conversation', 'cozy_cafe', 'low_crowd', 'short_date', 'easy_exit'],
  },
] as const

const datePresetOptions = [
  ['Tonight', 0],
  ['Tomorrow', 1],
  ['This weekend', 'weekend'],
] as const

const portlandAreaOptions = [
  'SE Portland',
  'NE Portland',
  'NW Portland',
  'Downtown Portland',
  'Pearl District',
  'Alberta Arts District',
  'Mississippi / Williams',
  'Sellwood / Moreland',
] as const

export const durationOptions = [
  { label: '90 minutes', mode: 'fixed_end', minutes: 90 },
  { label: '2-3 hours', mode: 'flexible', minutes: 180 },
  { label: 'Open-ended', mode: 'open_ended', minutes: 0 },
] as const

export function durationSettingFor(index: number) {
  return durationOptions[Math.max(0, Math.min(durationOptions.length - 1, Math.round(index)))]
}

const inviteStarters = [
  'Want to try this Thursday?',
  'I found a low-key place near us. Want me to send details?',
  'Coffee or mini golf? I found a couple options.',
  'This looks like it fits what you mentioned. Want to make it the plan?',
]

export const calmExitMessages = [
  "I'm going to head out now. Thanks for meeting me.",
  "I'm not feeling well, so I'm going to call it a night.",
  'Something came up at home and I need to leave now. Take care.',
  "My ride is here, so I'm heading out. Have a good night.",
] as const

const firmExitMessages = [
  "I can't stay. I'm leaving now.",
  "No. I'm leaving.",
  "Please don't follow me.",
] as const

export type TrustedContactIntent = 'call_five' | 'call_now' | 'help_now'

const trustedContactOptions: Array<{
  id: TrustedContactIntent
  label: string
  tone: string
  helper: string
}> = [
  {
    id: 'call_five',
    label: 'Call in 5 minutes',
    tone: 'Discreet',
    helper: 'Ask for a normal call that gives you a reason to leave.',
  },
  {
    id: 'call_now',
    label: 'Call me now',
    tone: 'Clear',
    helper: 'Ask them to call immediately and stay on the phone.',
  },
  {
    id: 'help_now',
    label: 'I need help leaving',
    tone: 'Urgent',
    helper: 'Share the public venue and ask them to follow your agreed safety plan.',
  },
]

const meetingLabels: Record<MeetingMode, string> = {
  near_me: 'Meet near me',
  near_them: 'Meet near them',
  fair_midpoint: 'Fair midpoint',
  neutral_public: 'Neutral public area',
}

const dateStageLabels: Record<DateStage, string> = {
  first_date: 'First date',
  early_dating: 'Early dating',
  established: 'Established couple',
  anniversary: 'Anniversary',
  friend_date: 'Friend date',
}

const meetupStyleLabels: Record<MeetupStyle, string> = {
  meeting_there: 'Meeting there',
  i_pick_up: "I'm picking them up",
  they_pick_up: "They're picking me up",
  fair_midpoint: 'Fair midpoint',
  neutral_public: 'Neutral public area',
}

const alcoholLabels: Record<Intake['alcoholPreference'], string> = {
  alcohol_ok: 'alcohol okay',
  no_alcohol: 'no alcohol',
  mocktail_friendly: 'mocktail-friendly',
  avoid_bars: 'avoid bars',
}

const foodWantedLabels: Record<Intake['foodWanted'], string> = {
  yes: 'Include food',
  maybe: 'Maybe snacks/drinks',
  no: 'Skip food',
}

const indoorOutdoorLabels: Record<Intake['indoorOutdoor'], string> = {
  indoor: 'indoor',
  outdoor: 'outdoor',
  either: 'either',
  weather_safe: 'weather-safe',
}

const bookingLabels: Record<BookingType, string> = {
  free: 'Free',
  walk_in: 'Walk-in / verify wait',
  reservation: 'Reservation handoff',
  ticketed: 'Ticket handoff',
  unknown: 'Verify availability',
}

const crowdLabels = [
  'Usually quiet',
  'Usually moderate',
  'Peak around 7 PM',
  'Busy on weekends',
  'Good backup if crowded',
]

const trafficLabels = [
  'Traffic looks normal',
  'Add 10 minutes for evening traffic',
  'Running late risk: medium',
  'Easy route from the meet area',
  'Leave earlier if parking matters',
]

const stopWords = new Set([
  'about',
  'also',
  'and',
  'are',
  'both',
  'date',
  'dates',
  'for',
  'good',
  'great',
  'have',
  'enjoy',
  'enjoyed',
  'enjoys',
  'like',
  'likes',
  'love',
  'loved',
  'loves',
  'long',
  'place',
  'places',
  'said',
  'that',
  'the',
  'they',
  'this',
  'want',
  'with',
])

function parseStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

export function normalizeIntake(value: Intake): Intake {
  return { ...defaultIntake, ...value, budgetMode: 'total' }
}

function intakeForStorage(value: Intake): Intake {
  return { ...value, startLocation: 'Portland, OR' }
}

function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word))
  return [...new Set(words)]
}

function formatMoney(amount: number): string {
  return `$${amount}`
}

export function estimatedCostRange(amount: number): { low: number; high: number } {
  return {
    low: Math.max(20, Math.floor(amount / 10) * 10),
    high: Math.ceil((amount * 1.5) / 10) * 10,
  }
}

function formatCostRange(amount: number): string {
  const { low, high } = estimatedCostRange(amount)
  return `$${low}-$${high} example total`
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const leftover = minutes % 60
  return leftover ? `${hours} hr ${leftover} min` : `${hours} hr`
}

function durationSummary(intake: Intake): string {
  if (intake.endMode === 'fixed_end') return '90 minutes'
  if (intake.endMode === 'open_ended') return 'open-ended'
  return '2-3 hours'
}

function preferredVenueKinds(plan: DatePlan): CuratedVenueKind[] {
  const planTerms = [...plan.tags, ...plan.interestKeywords].map((term) => term.toLowerCase())
  const isCoffeePlan = planTerms.some((term) => /coffee|cafe|dessert/.test(term))
    && !planTerms.some((term) => /dinner|restaurant|sushi/.test(term))

  return isCoffeePlan ? ['cafe', 'dessert'] : ['restaurant']
}

function curatedVenueAreaForPlan(intake: Intake, plan: DatePlan): string {
  return plan.neighborhoods.find((area) => areaLabelsMatch(intake.dateArea, area))
    ?? plan.neighborhoods[0]
    ?? intake.dateArea
}

function curatedVenuesForPlan(intake: Intake, plan: DatePlan, limit = 4): CuratedVenueMatch[] {
  const preferredKinds = preferredVenueKinds(plan)
  const planArea = curatedVenueAreaForPlan(intake, plan)
  const matches = recommendCuratedVenues({
    area: planArea,
    categories: [...intake.activityTypes, ...intake.moodTypes, ...plan.tags, ...plan.interestKeywords],
    budgetMax: intake.budgetMax,
    cues: [
      intake.cuisineLikes,
      intake.dietaryLimits,
      intake.alcoholPreference === 'alcohol_ok' ? '' : 'easy without alcohol',
      intake.dateEnjoysText,
      intake.userEnjoysText,
    ].join(' '),
    avoidCues: intake.mustAvoid,
  }, recommendablePortlandVenues.length)
  const preferred = matches.filter(({ venue }) => preferredKinds.includes(venue.kind))
  const remaining = matches.filter(({ venue }) => !preferredKinds.includes(venue.kind))
  const sameAreaPreferred = preferred.filter(({ venue }) => areaLabelsMatch(planArea, venue.area))
  const sameAreaRemaining = remaining.filter(({ venue }) => areaLabelsMatch(planArea, venue.area))
  const ordered = [...sameAreaPreferred, ...preferred, ...sameAreaRemaining, ...remaining]
    .filter((match, index, items) => items.findIndex((item) => item.venue.id === match.venue.id) === index)

  return ordered.slice(0, limit)
}

function automaticVenueForPlan(
  plan: DatePlan,
  matches: CuratedVenueMatch[],
  planArea: string,
): CuratedVenueMatch | undefined {
  const kinds = preferredVenueKinds(plan)
  return matches.find(({ venue }) => kinds.includes(venue.kind) && areaLabelsMatch(planArea, venue.area))
}

function venuePriceTierFitsBudget(budgetMax: number, venue: CuratedVenue): boolean {
  const affordableTier = budgetMax <= 70 ? 1 : budgetMax <= 120 ? 2 : budgetMax <= 250 ? 3 : 4
  return venue.priceTierEstimate <= affordableTier
}

function venueMatchesAlcoholPreference(intake: Intake, venue: CuratedVenue): boolean {
  return intake.alcoholPreference === 'alcohol_ok' || venue.alcoholFit !== 'bar-forward'
}

function cleanLabel(value: string): string {
  return value.replace('_', ' ')
}

function formatPlanDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date not set'
  return date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
}

export function looksLikeStreetAddress(value: string): boolean {
  return /^\s*\d{1,6}\s+\S+/i.test(value.trim())
}

function primaryAnchor(plan: DatePlan, fallback = 'Portland area'): string {
  return plan.places?.find((place) => place.id === plan.featuredPlaceId)?.name
    ?? plan.places?.[0]?.name
    ?? plan.neighborhoods[0]
    ?? fallback
}

function normalizeArea(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function areaLabelsMatch(left: string, right: string): boolean {
  const a = normalizeArea(left)
  const b = normalizeArea(right)
  if (!a || !b) return false
  if (a === b) return true
  if (a === 'portland' || a === 'portland metro' || b === 'portland' || b === 'portland metro') return false
  return a.includes(b) || b.includes(a)
}

export function planMatchesArea(intake: Intake, plan: DatePlan): boolean {
  return plan.neighborhoods.some((area) => areaLabelsMatch(intake.dateArea, area))
}

function curatedVenuePlace(match: CuratedVenueMatch): Place {
  const { venue } = match
  return {
    id: venue.id,
    name: venue.name,
    category: venue.kind,
    neighborhood: `${venue.neighborhood}, ${venue.area}`,
    priceLevel: '$'.repeat(venue.priceTierEstimate),
    ratingSummary: 'Current ratings and review counts are not stored. Read current reviews before relying on this venue.',
    mapsLink: venue.mapsUrl,
    reviewLink: venue.reviewUrl,
    why: match.reason,
    warning: venue.verificationCaution,
  }
}

function canonicalCuratedVenueMatch(match?: CuratedVenueMatch): CuratedVenueMatch | undefined {
  if (!match) return undefined
  const venue = recommendablePortlandVenues.find((candidate) => candidate.id === match.venue.id)
  return venue ? { ...match, venue } : undefined
}

export function canonicalPlanFor(
  ranked: RankedPlan,
  intake: Intake,
  selectedVenue?: CuratedVenueMatch,
): CanonicalPlan {
  const places = new Map((ranked.plan.places ?? []).map((place) => [place.id, place]))
  const canonicalVenue = canonicalCuratedVenueMatch(selectedVenue)
  const replacement = canonicalVenue ? curatedVenuePlace(canonicalVenue) : undefined
  const stops = ranked.plan.itinerary.map((step) => ({
    ...step,
    place: replacement && step.placeId === ranked.plan.replaceablePlaceId
      ? replacement
      : step.placeId ? places.get(step.placeId) : undefined,
  }))
  const featuredIsReplaceable = ranked.plan.featuredPlaceId === ranked.plan.replaceablePlaceId
  const anchorPlace = featuredIsReplaceable && replacement
    ? replacement
    : places.get(ranked.plan.featuredPlaceId) ?? stops.find((stop) => stop.place)?.place

  return {
    planId: ranked.plan.id,
    title: ranked.plan.title,
    meetArea: meetAreaFor(intake, ranked.plan, canonicalVenue),
    anchorPlace,
    stops,
  }
}

export function trustedContactMessage(
  intent: TrustedContactIntent,
  ranked: RankedPlan,
  selectedVenue?: CuratedVenueMatch,
  intake?: Intake,
): string {
  if (intent === 'call_five') {
    return 'Please call me in 5 minutes and say you need me. I want an easy exit from a date.'
  }
  if (intent === 'call_now') {
    return 'Please call me now. I want to leave this date. Stay on the phone while I get to my ride.'
  }

  const canonical = intake ? canonicalPlanFor(ranked, intake, selectedVenue) : undefined
  const venue = canonical?.anchorPlace?.name ?? selectedVenue?.venue.name ?? primaryAnchor(ranked.plan, ranked.meetArea)
  const meetArea = canonical?.meetArea ?? ranked.meetArea
  return `I need help leaving now. I'm at ${venue}, ${meetArea}. Call me and stay on the phone. If I do not answer, follow our safety plan.`
}

function providerModeLabel(mode: ProviderMode): string {
  if (mode === 'external_link') return 'External provider - verify availability'
  if (mode === 'call') return 'User-initiated call link'
  if (mode === 'copy') return 'Copy details'
  if (mode === 'mock_checkout') return 'Demo checkout only'
  return 'Demo reservation only'
}

export function summarizeDatePlan(intake: Intake): string {
  const area = intake.dateArea || intake.startLocation
  return `${dateStageLabels[intake.dateStage]} in ${area} · ${durationSummary(intake)} · up to ${formatMoney(intake.budgetMax)} total`
}

export function summarizeInterests(intake: Intake): string {
  const interests = extractKeywords(`${intake.dateEnjoysText} ${intake.userEnjoysText}`).slice(0, 6)
  if (!interests.length) return 'Use the selected vibe and Portland defaults.'
  if (interests.length === 1) return `${interests[0]}.`
  if (interests.length === 2) return `${interests[0]} and ${interests[1]}.`
  return `${interests.slice(0, -1).join(', ')}, and ${interests.at(-1)}.`
}

function budgetSummary(intake: Intake): string {
  const preset = budgetOptions.find((option) => option.value === intake.budgetMax)
  return `${preset?.label ?? 'Custom max'}: up to ${formatMoney(intake.budgetMax)} total for the date. Private planning guide only.`
}

function offsetTime(start: string, offsetMinutes: number): string {
  const date = new Date(start)
  date.setMinutes(date.getMinutes() + offsetMinutes)
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function inviteTextFor(
  ranked: RankedPlan,
  intake: Intake,
  inviteDraft: string,
  selectedVenue?: CuratedVenueMatch,
): string {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  const stops = canonical.stops
    .map((stop) => `${offsetTime(intake.dateStart, stop.timeOffsetMinutes)} - ${stop.title}${stop.place ? ` at ${stop.place.name}` : ''}`)
    .join('\n')

  return `${inviteDraft}

Plan: ${canonical.title}
Public meet area: ${canonical.meetArea}
Date: ${formatPlanDate(intake.dateStart)}

Stops:
${stops}`
}

function toDateTimeLocal(date: Date): string {
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60_000)
  return local.toISOString().slice(0, 16)
}

type DatePresetValue = (typeof datePresetOptions)[number][1]

function resolveDatePresetOffset(value: DatePresetValue, now: Date): number {
  if (value !== 'weekend') return value
  const daysUntilSaturday = (6 - now.getDay() + 7) % 7
  return daysUntilSaturday === 0 ? 0 : daysUntilSaturday
}

export function dateWindow(now: Date, preset: DatePresetValue): { dateStart: string; dateEnd: string } {
  const daysFromToday = resolveDatePresetOffset(preset, now)
  const start = new Date(now)
  start.setDate(start.getDate() + daysFromToday)
  start.setHours(18, 30, 0, 0)

  if (daysFromToday === 0 && start.getTime() <= now.getTime()) {
    start.setTime(now.getTime() + 45 * 60_000)
    start.setSeconds(0, 0)
    start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15)
  }

  const end = new Date(start)
  end.setMinutes(end.getMinutes() + 180)
  return { dateStart: toDateTimeLocal(start), dateEnd: toDateTimeLocal(end) }
}

function dateKey(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

function inferDatePreset(dateStart: string, now = new Date()): string | null {
  const selected = new Date(dateStart)
  if (Number.isNaN(selected.getTime())) return null
  const match = datePresetOptions.find(([, preset]) => {
    const candidate = new Date(dateWindow(now, preset).dateStart)
    return dateKey(candidate) === dateKey(selected)
  })
  return match?.[0] ?? null
}

function leaveByTime(start: string): string {
  const date = new Date(start)
  date.setMinutes(date.getMinutes() - 25)
  return `Leave by ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
}

function dressWeatherNote(ranked: RankedPlan): string {
  if (ranked.plan.safetyProfile.outdoor) return 'Comfortable shoes and a light layer.'
  if (ranked.plan.bookingType === 'reservation') return 'Smart casual works. Build in a few minutes for check-in.'
  if (ranked.plan.bookingType === 'ticketed') return 'Bring ID and arrive early enough for entry.'
  return 'Keep it casual and weather-safe.'
}

export function meetAreaFor(intake: Intake, plan: DatePlan, selectedVenue?: CuratedVenueMatch): string {
  const canonicalVenue = canonicalCuratedVenueMatch(selectedVenue)
  const selectedVenueDefinesMeetArea = Boolean(
    canonicalVenue
    && plan.replaceablePlaceId
    && (plan.featuredPlaceId === plan.replaceablePlaceId || plan.itinerary[0]?.placeId === plan.replaceablePlaceId),
  )
  const publicArea = (selectedVenueDefinesMeetArea ? canonicalVenue?.venue.area : undefined)
    ?? plan.neighborhoods.find((area) => areaLabelsMatch(intake.dateArea, area))
    ?? plan.neighborhoods[0]
    ?? 'Portland public area'
  if (intake.meetingMode === 'fair_midpoint') return `Public midpoint in ${publicArea}`
  if (intake.meetingMode === 'neutral_public') return `${publicArea} public meet point`
  return `Public meet point in ${publicArea}`
}

function planMatchesAlcohol(intake: Intake, plan: DatePlan): boolean {
  if (intake.alcoholPreference === 'alcohol_ok') return true
  return !plan.safetyProfile.alcoholCentric && !plan.tags.some((tag) => tag.includes('bar'))
}

function rankAllPlans(intake: Intake): RankedPlan[] {
  const dateWords = extractKeywords(intake.dateEnjoysText)
  const userWords = extractKeywords(intake.userEnjoysText)
  const cuisineWords = extractKeywords(intake.cuisineLikes)
  const avoidWords = extractKeywords(intake.mustAvoid)
  const preferenceWords = [...intake.activityTypes, ...intake.moodTypes].flatMap((value) => extractKeywords(value))
  const dietaryNeeds = intake.dietaryLimits.trim()

  return plans
    .map((plan, index) => {
      let score = 0
      const reasons: string[] = []
      const warnings: string[] = []
      const searchable = [
        ...plan.tags,
        ...plan.interestKeywords,
        ...plan.neighborhoods,
        plan.title,
        plan.shortPitch,
        ...(plan.places ?? []).flatMap((place) => [place.name, place.category, place.neighborhood, place.why]),
      ].join(' ').toLowerCase()
      const dateMatches = dateWords.filter((word) => searchable.includes(word))
      const userMatches = userWords.filter((word) => searchable.includes(word))
      const cuisineMatches = cuisineWords.filter((word) => searchable.includes(word))
      const avoidMatches = avoidWords.filter((word) => searchable.includes(word))
      const preferenceMatches = preferenceWords.filter((word) => searchable.includes(word))
      const areaMatch = planMatchesArea(intake, plan)
      const estimatedCostHigh = estimatedCostRange(plan.estimatedCostTotal).high
      const budgetFits = estimatedCostHigh <= intake.budgetMax
      const hasFood = /food|dinner|restaurant|sushi|coffee|dessert|mocktail|market/.test(searchable)
      const isQuiet = /quiet|low pressure|bookstore|coffee|park|walkable/.test(searchable)
      const isHighEnergy = /comedy|music|social|class|adventurous|tickets/.test(searchable)

      if (dateMatches.length) {
        score += Math.min(30, dateMatches.length * 8)
        reasons.push(`Matches what they enjoy: ${dateMatches.slice(0, 3).join(', ')}.`)
      }
      if (userMatches.length) {
        score += Math.min(20, userMatches.length * 5)
        reasons.push(`Also fits your taste: ${userMatches.slice(0, 3).join(', ')}.`)
      }
      if (cuisineMatches.length) {
        score += 10
        reasons.push(`Works with the food cues you entered: ${cuisineMatches.slice(0, 2).join(', ')}.`)
      }
      if (preferenceMatches.length) {
        score += Math.min(18, preferenceMatches.length * 4)
        reasons.push(`Matches your selected vibe: ${preferenceMatches.slice(0, 3).join(', ')}.`)
      }
      if (areaMatch) {
        score += 28
        reasons.push('Fits the Portland area you selected.')
      } else {
        score -= 30
        warnings.push(`Different area: this plan uses ${plan.neighborhoods[0] ?? 'another Portland area'}, not ${intake.dateArea}.`)
      }
      if (budgetFits) {
        score += 18
        reasons.push(`Fits your ${formatMoney(intake.budgetMax)} total-date budget.`)
      } else {
        const overBy = estimatedCostHigh - intake.budgetMax
        score -= 35
        warnings.push(`Estimated range reaches ${formatMoney(estimatedCostHigh)}, up to ${formatMoney(overBy)} over budget.`)
      }
      if (intake.endMode === 'open_ended' || plan.estimatedDurationMinutes <= 240) {
        score += 8
      }
      if ((intake.firstDateSafeMode || intake.dateStage === 'first_date') && plan.safetyProfile.goodForFirstDate) {
        score += 10
        reasons.push('Keeps the plan public and first-date safe.')
      }
      if (intake.indoorOutdoor === 'indoor' && !plan.safetyProfile.indoor) {
        score -= 18
        warnings.push('Outdoor plan conflicts with indoor preference.')
      }
      if (intake.indoorOutdoor === 'outdoor' && !plan.safetyProfile.outdoor) {
        score -= 10
      }
      if (!planMatchesAlcohol(intake, plan)) {
        score -= 25
        warnings.push('Alcohol preference needs a safer alternative.')
      }
      if (intake.foodWanted === 'yes' && hasFood) score += 8
      if (intake.foodWanted === 'no' && hasFood) {
        score -= 12
        warnings.push('Includes a food or drink stop even though food was marked unnecessary.')
      }
      if (dietaryNeeds && hasFood) {
        warnings.push(`Verify dietary needs directly with each venue: ${dietaryNeeds}.`)
      }
      if (intake.energyLevel <= 2 && isQuiet) score += 7
      if (intake.energyLevel <= 2 && isHighEnergy) score -= 7
      if (intake.energyLevel >= 4 && isHighEnergy) score += 7
      if (intake.romanceLevel >= 4 && /romantic|special|jazz|garden|scenic/.test(searchable)) score += 7
      if (intake.crowdComfort <= 2 && isQuiet) score += 6
      if (intake.crowdComfort <= 2 && /social|tickets|comedy|music/.test(searchable)) score -= 6
      if ((intake.transportMode === 'walking' || intake.transportMode === 'biking') && /walkable|walk|park/.test(searchable)) {
        score += 6
      }
      if (avoidMatches.length) {
        score -= 20
        warnings.push(`May conflict with avoid list: ${avoidMatches.slice(0, 2).join(', ')}.`)
      }
      if (plan.bookingType === 'reservation' || plan.bookingType === 'ticketed') {
        score += 8
        reasons.push('Has a clear booking or reservation handoff.')
      }
      if (plan.backupOptions.length) {
        score += 5
        reasons.push('Includes a backup if the main plan gets crowded.')
      }
      if (!dateMatches.length && !userMatches.length) {
        reasons.push('A practical backup that still fits the date window.')
      }

      return {
        plan,
        score,
        reasons: reasons.slice(0, 4),
        warnings,
        meetArea: meetAreaFor(intake, plan),
        trafficNote: trafficLabels[index % trafficLabels.length],
        leaveBy: leaveByTime(intake.dateStart),
        crowdForecast: crowdLabels[index % crowdLabels.length],
        crowdBackup: `Backup if crowded: ${plan.backupOptions[0] ?? 'nearby quiet cafe'}.`,
        areaMatch,
        budgetFits,
        estimatedCostHigh,
      }
    })
    .sort((a, b) => {
      const aEligible = Number(a.areaMatch && a.budgetFits)
      const bEligible = Number(b.areaMatch && b.budgetFits)
      if (aEligible !== bEligible) return bEligible - aEligible
      if (a.areaMatch !== b.areaMatch) return Number(b.areaMatch) - Number(a.areaMatch)
      if (a.budgetFits !== b.budgetFits) return Number(b.budgetFits) - Number(a.budgetFits)
      return b.score - a.score
    })
}

export function rankPlans(intake: Intake): RankedPlan[] {
  return rankAllPlans(intake).slice(0, 3)
}

export function aiCandidateInputsFor(intake: Intake, rankedPlans: RankedPlan[]): AiItineraryCandidate[] {
  return rankedPlans.map((ranked) => {
    const { plan } = ranked
    const firstDateSafetyRequired = intake.firstDateSafeMode || intake.dateStage === 'first_date'
    const alcoholCompatible = planMatchesAlcohol(intake, plan)
    const safetyEligible = plan.safetyProfile.publicPlace
      && (!firstDateSafetyRequired || plan.safetyProfile.goodForFirstDate)
      && alcoholCompatible
    const preferredKinds = preferredVenueKinds(plan)
    const venueOptions = curatedVenuesForPlan(intake, plan)
      .filter(({ venue }) => (
        areaLabelsMatch(intake.dateArea, venue.area)
        && preferredKinds.includes(venue.kind)
        && venuePriceTierFitsBudget(intake.budgetMax, venue)
        && venueMatchesAlcoholPreference(intake, venue)
        && venue.status === 'active'
      ))
      .map(({ venue }) => ({
        venueId: venue.id,
        areaMatch: true,
        categoryMatch: true,
        available: true,
      }))
    const planTerms = new Set([...plan.tags, ...plan.interestKeywords].map((term) => term.toLowerCase()))
    const structuredInterests = [...intake.activityTypes, ...intake.moodTypes]
      .map((term) => term.toLowerCase())
    const quietRequested = structuredInterests.some((term) => (
      ['quiet', 'quiet_conversation', 'low_crowd', 'cozy_cafe', 'easy_exit'].includes(term)
    ))
    const quietFit = quietRequested && [...planTerms].some((term) => /quiet|low pressure|coffee|cafe|bookstore|park|walk/.test(term))
    const interestMatch = structuredInterests.some((term) => planTerms.has(term))
    const weatherSafe = intake.indoorOutdoor === 'weather_safe' && plan.safetyProfile.indoor
    const reasonCodes: AiReasonCode[] = [
      ...(ranked.areaMatch ? ['AREA_MATCH' as const] : []),
      ...(ranked.budgetFits ? ['BUDGET_MATCH' as const] : []),
      ...(quietFit ? ['QUIET_FIT' as const] : []),
      ...(interestMatch ? ['INTEREST_MATCH' as const] : []),
      ...(plan.safetyProfile.publicPlace && plan.safetyProfile.goodForFirstDate && alcoholCompatible
        ? ['FIRST_DATE_SAFE' as const]
        : []),
      ...(weatherSafe ? ['WEATHER_SAFE' as const] : []),
      ...(plan.backupOptions.length > 0 ? ['BACKUP_AVAILABLE' as const] : []),
    ]

    return {
      planId: plan.id,
      estimatedCostHigh: ranked.estimatedCostHigh,
      durationMinutes: plan.estimatedDurationMinutes,
      areaMatch: ranked.areaMatch,
      budgetFits: ranked.budgetFits,
      safetyEligible,
      venueOptions,
      reasonCodes,
    }
  })
}

export function aiCompositionDisclosure(providerMode: AiItineraryComposition['providerMode']) {
  if (providerMode === 'fallback') {
    return {
      eyebrow: 'Deterministic fallback',
      title: 'AI preview unavailable — no AI selection applied',
      detail: 'LumaDate kept the original deterministic plan ranking and eligible venue choices.',
    }
  }
  if (providerMode === 'hosted') {
    return {
      eyebrow: 'AI-assisted composition',
      title: 'AI-assisted composition — validated by LumaDate',
      detail: 'LumaDate controls every plan, venue, and visible explanation shown below.',
    }
  }
  return {
    eyebrow: 'AI foundation preview',
    title: 'AI foundation preview — safe mock, no hosted model connected',
    detail: 'LumaDate controls every plan, venue, and visible explanation shown below.',
  }
}

export function aiCompositionToast(providerMode: AiItineraryComposition['providerMode']): string {
  if (providerMode === 'fallback') return 'AI preview unavailable - deterministic plans kept.'
  if (providerMode === 'hosted') return 'Validated AI composition generated - pick one to inspect.'
  return 'Safe mock composition generated - pick one to inspect.'
}

export function aiCompositionApplicationDecision(composition: AiItineraryComposition) {
  const appliesAiSelection = composition.providerMode !== 'fallback'
  return {
    activePlanId: appliesAiSelection && composition.primaryPlanId ? composition.primaryPlanId : null,
    displayedPlans: appliesAiSelection ? composition.plans : [],
    disclosure: aiCompositionDisclosure(composition.providerMode),
    toast: aiCompositionToast(composition.providerMode),
  }
}

export type AiVenueSelectionState = {
  selectedVenueByPlan: Record<string, string>
  ownedByAi: Record<string, string>
}

export function nextAiVenueSelectionState(
  current: Record<string, string>,
  ownedByAi: Record<string, string>,
  composition: AiItineraryComposition | null,
): AiVenueSelectionState {
  const selectedVenueByPlan = { ...current }

  for (const [planId, venueId] of Object.entries(ownedByAi)) {
    if (selectedVenueByPlan[planId] === venueId) delete selectedVenueByPlan[planId]
  }

  const nextOwnedByAi: Record<string, string> = {}
  if (composition?.providerMode !== 'fallback') {
    for (const plan of composition?.plans ?? []) {
      if (plan.venueId && selectedVenueByPlan[plan.planId] === undefined) {
        selectedVenueByPlan[plan.planId] = plan.venueId
        nextOwnedByAi[plan.planId] = plan.venueId
      }
    }
  }

  return { selectedVenueByPlan, ownedByAi: nextOwnedByAi }
}

export function syncSavedItinerariesWithVenueSelections(
  saved: SavedItinerary[],
  selectedVenueByPlan: Record<string, string>,
  rankedPlans: RankedPlan[],
  intake: Intake,
): SavedItinerary[] {
  const allRankedPlans = rankAllPlans(intake)
  return saved.map((item) => {
    const ranked = rankedPlans.find((candidate) => candidate.plan.id === item.planId)
      ?? allRankedPlans.find((candidate) => candidate.plan.id === item.planId)
    if (!ranked) return item

    const matches = curatedVenuesForPlan(intake, ranked.plan)
    const selectedVenue = matches.find(({ venue }) => venue.id === selectedVenueByPlan[item.planId])
      ?? automaticVenueForPlan(ranked.plan, matches, curatedVenueAreaForPlan(intake, ranked.plan))
    const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
    return {
      ...item,
      title: canonical.title,
      meetArea: canonical.meetArea,
      venueId: selectedVenue?.venue.id,
      venueName: selectedVenue?.venue.name,
      stopIds: canonical.stops.map((stop) => stop.id),
      anchorName: canonical.anchorPlace?.name,
      anchorMapsLink: canonical.anchorPlace?.mapsLink,
    }
  })
}

export function syncSavedItinerariesAfterAiInvalidation(
  saved: SavedItinerary[],
  selectedVenueByPlan: Record<string, string>,
  ownedByAi: Record<string, string>,
  nextIntake: Intake,
): SavedItinerary[] {
  const nextVenueState = nextAiVenueSelectionState(selectedVenueByPlan, ownedByAi, null)
  return syncSavedItinerariesWithVenueSelections(
    saved,
    nextVenueState.selectedVenueByPlan,
    rankAllPlans(nextIntake),
    nextIntake,
  )
}

export function syncSavedItinerariesAfterIntakeReplacement(
  saved: SavedItinerary[],
  nextIntake: Intake,
): SavedItinerary[] {
  return syncSavedItinerariesWithVenueSelections(
    saved,
    {},
    rankAllPlans(nextIntake),
    nextIntake,
  )
}

type AiGenerationToken = {
  epoch: number
  controller: AbortController
}

export type AiGenerationCoordinator = {
  begin: () => AiGenerationToken
  invalidate: () => void
  isCurrent: (token: AiGenerationToken) => boolean
  finish: (token: AiGenerationToken) => void
}

export function createAiGenerationCoordinator(): AiGenerationCoordinator {
  let epoch = 0
  let activeController: AbortController | null = null

  return {
    begin() {
      activeController?.abort()
      epoch += 1
      activeController = new AbortController()
      return { epoch, controller: activeController }
    },
    invalidate() {
      epoch += 1
      activeController?.abort()
      activeController = null
    },
    isCurrent(token) {
      return token.epoch === epoch
        && token.controller === activeController
        && !token.controller.signal.aborted
    },
    finish(token) {
      if (token.epoch === epoch && token.controller === activeController) activeController = null
    },
  }
}

export async function runCurrentAiGeneration<T>(
  coordinator: AiGenerationCoordinator,
  task: (signal: AbortSignal) => Promise<T>,
  apply: (value: T) => void,
): Promise<boolean> {
  const token = coordinator.begin()
  try {
    const value = await task(token.controller.signal)
    if (!coordinator.isCurrent(token)) return false
    apply(value)
    return true
  } finally {
    coordinator.finish(token)
  }
}

export function conciergePlanCandidatesFor(
  intake: Intake,
  rankedPlans: RankedPlan[],
): ConciergePlanCandidate[] {
  const eligibleByPlan = new Map(
    aiCandidateInputsFor(intake, rankedPlans).map((candidate) => [candidate.planId, candidate]),
  )

  return rankedPlans.map((ranked) => {
    const { plan } = ranked
    const eligibility = eligibleByPlan.get(plan.id)
    const searchable = [
      ...plan.tags,
      ...plan.interestKeywords,
      ...(plan.places ?? []).flatMap((place) => [place.category, place.why]),
    ].join(' ').toLowerCase()

    return {
      planId: plan.id,
      title: plan.title,
      estimatedCostHigh: ranked.estimatedCostHigh,
      durationMinutes: plan.estimatedDurationMinutes,
      eligible: Boolean(
        eligibility?.areaMatch
        && eligibility.budgetFits
        && eligibility.safetyEligible
        && eligibility.venueOptions.length > 0
      ),
      isQuiet: /quiet|conversation|low pressure|bookstore|coffee|cafe/.test(searchable),
      isIndoor: plan.safetyProfile.indoor,
      isRomantic: /romantic|special|jazz|garden|scenic|thoughtful/.test(searchable),
      hasFood: /food|dinner|restaurant|sushi|coffee|cafe|dessert|mocktail|drink/.test(searchable),
    }
  })
}

function App() {
  const aiFeatureMode = getAiFeatureMode(window.location.search)
  const [started, setStarted] = useState(false)
  const [experienceMode, setExperienceMode] = useState<'personal' | 'demo'>('personal')
  const [storageBlocked, setStorageBlocked] = useState(false)
  const sessionConsent = useRef(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [acknowledgementOpen, setAcknowledgementOpen] = useState(false)
  const [hasChosenPlan, setHasChosenPlan] = useState(false)
  const [tab, setTab] = useState<Tab>('plan')
  const [intake, setIntake] = useState<Intake>(() => normalizeIntake(parseStored(storageKeys.intake, defaultIntake)))
  const [activeId, setActiveId] = useState('portland-park-restaurant-walk')
  const [sheet, setSheet] = useState<Sheet>(null)
  const [lateMinutes, setLateMinutes] = useState(10)
  const [copied, setCopied] = useState('')
  const [adjustmentMessage, setAdjustmentMessage] = useState('')
  const [inviteDraft, setInviteDraft] = useState(inviteStarters[1])
  const [reminders, setReminders] = useState<ReminderSettings>(() =>
    parseStored(storageKeys.reminders, defaultReminders),
  )
  const [saved, setSaved] = useState<SavedItinerary[]>(() => parseStored(storageKeys.saved, []))
  const [selectedVenueByPlan, setSelectedVenueByPlan] = useState<Record<string, string>>({})
  const [aiOwnedVenueByPlan, setAiOwnedVenueByPlan] = useState<Record<string, string>>({})
  const [aiComposition, setAiComposition] = useState<AiItineraryComposition | null>(null)
  const entryTriggerRef = useRef<HTMLButtonElement | null>(null)
  const pendingAcknowledgedActionRef = useRef<(() => void) | null>(null)
  const intakeRef = useRef(intake)
  const selectedVenueByPlanRef = useRef(selectedVenueByPlan)
  const aiOwnedVenueByPlanRef = useRef(aiOwnedVenueByPlan)
  const aiGenerationCoordinatorRef = useRef<AiGenerationCoordinator | null>(null)
  const aiGenerationCoordinator = aiGenerationCoordinatorRef.current ?? createAiGenerationCoordinator()
  aiGenerationCoordinatorRef.current = aiGenerationCoordinator
  intakeRef.current = intake
  selectedVenueByPlanRef.current = selectedVenueByPlan
  aiOwnedVenueByPlanRef.current = aiOwnedVenueByPlan

  const allRankedPlans = useMemo(() => rankAllPlans(intake), [intake])
  const rankedPlans = useMemo(() => allRankedPlans.slice(0, 3), [allRankedPlans])
  const active = allRankedPlans.find((item) => item.plan.id === activeId) ?? rankedPlans[0]
  const venueSuggestionsByPlan = useMemo(() => Object.fromEntries(
    allRankedPlans.map((ranked) => [ranked.plan.id, curatedVenuesForPlan(intake, ranked.plan)]),
  ) as Record<string, CuratedVenueMatch[]>, [allRankedPlans, intake])
  const venueSuggestions = venueSuggestionsByPlan[active.plan.id] ?? []
  const selectedVenueMatch = venueSuggestions.find(({ venue }) => venue.id === selectedVenueByPlan[active.plan.id])
    ?? automaticVenueForPlan(active.plan, venueSuggestions, curatedVenueAreaForPlan(intake, active.plan))
  const adjustVenueByPlan = useMemo(() => Object.fromEntries(
    allRankedPlans.map((ranked) => {
      const matches = venueSuggestionsByPlan[ranked.plan.id] ?? []
      const selected = matches.find(({ venue }) => venue.id === selectedVenueByPlan[ranked.plan.id])
        ?? automaticVenueForPlan(ranked.plan, matches, curatedVenueAreaForPlan(intake, ranked.plan))
      return [ranked.plan.id, selected]
    }),
  ) as Record<string, CuratedVenueMatch | undefined>, [
    allRankedPlans,
    intake,
    selectedVenueByPlan,
    venueSuggestionsByPlan,
  ])

  const pendingSave = useRef<SavedItinerary | null>(null)
  function remember(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
      return true
    } catch {
      setStorageBlocked(true)
      return false
    }
  }

  useEffect(() => { remember(storageKeys.intake, intakeForStorage(intake)) }, [intake])
  useEffect(() => { remember(storageKeys.reminders, reminders) }, [reminders])
  useEffect(() => {
    const persisted = remember(storageKeys.saved, saved)
    const requested = pendingSave.current
    pendingSave.current = null
    if (requested && saved.some((entry) => entry.id === requested.id)) {
      showToast(persisted ? `${requested.title} saved for later` : 'Kept in this tab only')
    }
  }, [saved])

  useEffect(() => () => aiGenerationCoordinator.invalidate(), [aiGenerationCoordinator])

  useEffect(() => {
    if (!allRankedPlans.some((item) => item.plan.id === activeId) && rankedPlans[0]) {
      setActiveId(rankedPlans[0].plan.id)
    }
  }, [activeId, allRankedPlans, rankedPlans])

  function commitAiVenueSelectionState(state: AiVenueSelectionState) {
    selectedVenueByPlanRef.current = state.selectedVenueByPlan
    aiOwnedVenueByPlanRef.current = state.ownedByAi
    setSelectedVenueByPlan(state.selectedVenueByPlan)
    setAiOwnedVenueByPlan(state.ownedByAi)
  }

  function invalidateAiComposition(nextIntake: Intake) {
    aiGenerationCoordinator.invalidate()
    const previousSelectedVenueByPlan = selectedVenueByPlanRef.current
    const previousOwnedByAi = aiOwnedVenueByPlanRef.current
    const nextVenueState = nextAiVenueSelectionState(
      previousSelectedVenueByPlan,
      previousOwnedByAi,
      null,
    )
    commitAiVenueSelectionState(nextVenueState)
    setAiComposition(null)
    setSaved((current) => syncSavedItinerariesAfterAiInvalidation(
      current,
      previousSelectedVenueByPlan,
      previousOwnedByAi,
      nextIntake,
    ))
  }

  function commitIntake(update: (current: Intake) => Intake) {
    const nextIntake = update(intakeRef.current)
    intakeRef.current = nextIntake
    invalidateAiComposition(nextIntake)
    setIntake(nextIntake)
  }

  function replaceIntake(nextIntake: Intake) {
    aiGenerationCoordinator.invalidate()
    commitAiVenueSelectionState({ selectedVenueByPlan: {}, ownedByAi: {} })
    setAiComposition(null)
    setSaved((current) => syncSavedItinerariesAfterIntakeReplacement(current, nextIntake))
    intakeRef.current = nextIntake
    setIntake(nextIntake)
  }

  function updateIntake<K extends keyof Intake>(key: K, value: Intake[K]) {
    commitIntake((current) => ({ ...current, [key]: value }))
  }

  function updateMeetupStyle(value: MeetupStyle) {
    const meetingMode: MeetingMode =
      value === 'fair_midpoint' ? 'fair_midpoint' : value === 'neutral_public' ? 'neutral_public' : 'near_me'
    commitIntake((current) => ({ ...current, meetupStyle: value, meetingMode }))
  }

  function toggleActivity(value: string) {
    commitIntake((current) => {
      const exists = current.activityTypes.includes(value)
      return {
        ...current,
        activityTypes: exists
          ? current.activityTypes.filter((item) => item !== value)
          : [...current.activityTypes, value],
      }
    })
  }

  function toggleMood(value: string) {
    commitIntake((current) => {
      const exists = current.moodTypes.includes(value)
      return {
        ...current,
        moodTypes: exists ? current.moodTypes.filter((item) => item !== value) : [...current.moodTypes, value],
      }
    })
  }

  function toggleAvoid(value: string) {
    commitIntake((current) => {
      const items = current.mustAvoid
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
      const exists = items.some((item) => item.toLowerCase() === value.toLowerCase())
      const nextItems = exists ? items.filter((item) => item.toLowerCase() !== value.toLowerCase()) : [...items, value]
      return { ...current, mustAvoid: nextItems.join(', ') }
    })
  }

  async function copyText(label: string, text: string, selector?: string) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(label)
    } catch {
      const target = selector ? document.querySelector<HTMLTextAreaElement>(selector) : null
      if (target) {
        target.focus()
        target.select()
        showToast('Copy blocked by browser. Text selected for manual copy.')
      } else {
        showToast('Copy blocked by browser. Select the text and copy manually.')
      }
    }
  }

  function showToast(label: string) {
    setCopied(label)
    window.setTimeout(() => setCopied(''), 6000)
  }

  function selectedVenueFor(ranked: RankedPlan): CuratedVenueMatch | undefined {
    const matches = venueSuggestionsByPlan[ranked.plan.id] ?? []
    return matches.find(({ venue }) => venue.id === selectedVenueByPlan[ranked.plan.id])
      ?? automaticVenueForPlan(ranked.plan, matches, curatedVenueAreaForPlan(intake, ranked.plan))
  }

  function savePlan(ranked: RankedPlan) {
    const venueMatch = selectedVenueFor(ranked)
    const wasAlreadySaved = saved.some((item) => item.planId === ranked.plan.id)
    if (wasAlreadySaved) {
      showToast(`${ranked.plan.title} is already saved`)
      return
    }
    const canonical = canonicalPlanFor(ranked, intake, venueMatch)
    const record: SavedItinerary = {
      id: `${ranked.plan.id}-${Date.now()}`,
      planId: ranked.plan.id,
      title: ranked.plan.title,
      meetArea: canonical.meetArea,
      venueId: venueMatch?.venue.id,
      venueName: venueMatch?.venue.name,
      stopIds: canonical.stops.map((stop) => stop.id),
      anchorName: canonical.anchorPlace?.name,
      anchorMapsLink: canonical.anchorPlace?.mapsLink,
      savedAt: new Date().toISOString(),
    }
    pendingSave.current = record
    setSaved((current) => [record, ...current.filter((item) => item.planId !== ranked.plan.id)])
  }

  async function showItinerary() {
    setHasChosenPlan(false)
    if (aiFeatureMode === 'deterministic') {
      invalidateAiComposition(intakeRef.current)
      setTab('options')
      showToast('Plans generated - pick one to inspect.')
      window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
      return
    }

    const intakeSnapshot = intakeRef.current
    const rankedPlansSnapshot = rankPlans(intakeSnapshot)
    const request = createAiItineraryRequest({
      intake: intakeSnapshot,
      candidates: aiCandidateInputsFor(intakeSnapshot, rankedPlansSnapshot),
    })
    const applied = await runCurrentAiGeneration(
      aiGenerationCoordinator,
      (signal) => composeAiItinerarySafely(request, mockItineraryComposer, { trustedMode: 'mock', signal }),
      (composition) => {
        const applicationDecision = aiCompositionApplicationDecision(composition)
        const nextVenueState = nextAiVenueSelectionState(
          selectedVenueByPlanRef.current,
          aiOwnedVenueByPlanRef.current,
          composition,
        )
        setAiComposition(composition)
        commitAiVenueSelectionState(nextVenueState)
        setSaved((current) => syncSavedItinerariesWithVenueSelections(
          current,
          nextVenueState.selectedVenueByPlan,
          rankedPlansSnapshot,
          intakeSnapshot,
        ))
        if (applicationDecision.activePlanId) setActiveId(applicationDecision.activePlanId)
        setTab('options')
        showToast(applicationDecision.toast)
      },
    )
    if (!applied) return
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
  }

  function openPlan(ranked = active) {
    setActiveId(ranked.plan.id)
    setHasChosenPlan(true)
    setTab('itinerary')
    showToast('Itinerary opened.')
    window.setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      document.querySelector<HTMLElement>('.itinerary')?.focus()
    }, 0)
  }

  function selectVenue(venueId: string) {
    const match = venueSuggestions.find(({ venue }) => venue.id === venueId)
    if (!match) return
    const canonical = canonicalPlanFor(active, intake, match)
    const selected = { ...selectedVenueByPlanRef.current, [active.plan.id]: venueId }
    const ownedByAi = { ...aiOwnedVenueByPlanRef.current }
    delete ownedByAi[active.plan.id]
    commitAiVenueSelectionState({ selectedVenueByPlan: selected, ownedByAi })
    setAiComposition((current) => current ? {
      ...current,
      plans: current.plans.map((plan) => plan.planId === active.plan.id
        ? { ...plan, venueId: undefined }
        : plan),
    } : null)
    setSaved((current) => current.map((item) => item.planId === active.plan.id
      ? {
        ...item,
        meetArea: canonical.meetArea,
        venueId,
        venueName: match.venue.name,
        stopIds: canonical.stops.map((stop) => stop.id),
        anchorName: canonical.anchorPlace?.name,
        anchorMapsLink: canonical.anchorPlace?.mapsLink,
        savedAt: new Date().toISOString(),
      }
      : item))
    showToast(`Venue changed to ${match.venue.name}`)
  }

  function requestEntry(intent: EntryIntent) {
    if (intent === 'demo') {
      startDemo()
      return
    }
    beginEntry(intent)
  }

  function beginEntry(intent: EntryIntent) {
    if (intent === 'demo') {
      startDemo()
      return
    }
    const nextIntake = createDefaultIntake()
    setSheet(null)
    replaceIntake(nextIntake)
    setExperienceMode('personal')
    setHasChosenPlan(false)
    setActiveId(rankPlans(nextIntake)[0]?.plan.id ?? 'portland-park-restaurant-walk')
    setStarted(true)
    setTab('plan')
    showToast('Planning flow opened.')
  }

  function requireAcknowledgement(action: () => void, trigger?: HTMLButtonElement) {
    try {
      if (sessionStorage.getItem(acknowledgementKey) === 'true') sessionConsent.current = true
    } catch {
      // The guest can still consent in this tab when storage is disabled.
    }
    if (sessionConsent.current) {
      action()
      return
    }
    entryTriggerRef.current = trigger ?? null
    pendingAcknowledgedActionRef.current = action
    setAcknowledged(false)
    setAcknowledgementOpen(true)
  }

  function continueAcknowledgedAction() {
    if (!acknowledged) return
    sessionConsent.current = true
    try {
      sessionStorage.setItem(acknowledgementKey, 'true')
    } catch {
      // Use the in-memory acknowledgement until this page closes.
    }
    const action = pendingAcknowledgedActionRef.current
    pendingAcknowledgedActionRef.current = null
    setAcknowledgementOpen(false)
    action?.()
  }

  function startDemo() {
    const nextIntake = createExampleIntake()
    setSheet(null)
    replaceIntake(nextIntake)
    setExperienceMode('demo')
    setHasChosenPlan(false)
    setActiveId(rankPlans(nextIntake)[0]?.plan.id ?? 'portland-park-restaurant-walk')
    setStarted(true)
    setTab('options')
    showToast('Clearly labeled example loaded.')
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
  }

  function clearDemoData() {
    aiGenerationCoordinator.invalidate()
    let cleared = true
    try {
      localStorage.removeItem(storageKeys.intake)
      localStorage.removeItem(storageKeys.saved)
      localStorage.removeItem(storageKeys.reminders)
    } catch {
      cleared = false
      setStorageBlocked(true)
    }
    const nextIntake = createDefaultIntake()
    intakeRef.current = nextIntake
    setIntake(nextIntake)
    setExperienceMode('personal')
    commitAiVenueSelectionState({ selectedVenueByPlan: {}, ownedByAi: {} })
    setAiComposition(null)
    setSaved([])
    setReminders(defaultReminders)
    showToast(cleared ? 'Full planner data cleared' : 'Reset this tab only. Browser data could not be cleared.')
  }

  if (!started) {
    return (
      <main className="welcome">
        <section className="welcome-panel">
          <span className="alpha-badge">Portland controlled alpha</span>
          <div className="brand-lockup">
            <span className="brand-mark image-mark">
              <img src={lumaDateEmblem} alt="" />
            </span>
            <span>LumaDate</span>
          </div>
          <p className="landing-promise">A Portland date plan you can actually use tonight.</p>
          <h1>Plan a great Portland date in minutes.</h1>
          <p>Tell us the area, vibe, and budget. We'll build three practical plans with real places, a public meet point, and an easy backup.</p>
          <div className="welcome-actions">
            <button type="button" className="primary" onClick={() => requestEntry('personal')}>
              Build my plan
            </button>
            <button type="button" className="secondary" onClick={() => requestEntry('demo')}>
              Preview an example
            </button>
          </div>
          <AlphaFooter compact />
        </section>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <div className="brand-lockup">
            <span className="brand-mark image-mark">
              <img src={lumaDateEmblem} alt="" />
            </span>
            <span>LumaDate</span>
          </div>
          <span className="topbar-alpha">Portland controlled alpha</span>
          <p>Thoughtful date plans without the stress.</p>
        </div>
        <button type="button" className="ghost" onClick={() => setSheet('saved')}>
          Saved ({saved.length})
        </button>
      </header>

      {storageBlocked && (
        <p className="demo-profile-banner" role="status">Storage unavailable. Changes may be lost when this tab closes.</p>
      )}
      {experienceMode === 'demo' && (
        <div className="demo-profile-banner" role="status">
          <strong>Demo profile</strong>
          <span>These answers and results are examples, not your data.</span>
        </div>
      )}

      <section className={tab === 'plan' || tab === 'options' ? 'main-grid plan-only' : 'main-grid'}>
        <div className="planner-column">
          {tab === 'plan' && (
            <IntakeWizard
              intake={intake}
              onChange={updateIntake}
              onMeetupStyle={updateMeetupStyle}
              onToggleActivity={toggleActivity}
              onToggleMood={toggleMood}
              onToggleAvoid={toggleAvoid}
              onGenerate={(trigger) => requireAcknowledgement(() => void showItinerary(), trigger)}
            />
          )}

          {tab === 'options' && (
            <ResultsPanel
              rankedPlans={rankedPlans}
              intake={intake}
              aiComposition={aiComposition}
              chosenPlanId={hasChosenPlan ? active.plan.id : null}
              venuesByPlan={venueSuggestionsByPlan}
              selectedVenueByPlan={selectedVenueByPlan}
              saved={saved}
              onChoose={(ranked, trigger) => requireAcknowledgement(() => openPlan(ranked), trigger)}
              onSave={(ranked, trigger) => requireAcknowledgement(() => savePlan(ranked), trigger)}
            />
          )}

          {tab === 'itinerary' && (
            <ItineraryPanel
              ranked={active}
              intake={intake}
              onOpenSheet={setSheet}
              onGoAdjust={() => {
                setTab('adjust')
                window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
              }}
              onCompare={() => {
                setTab('options')
                window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
              }}
              inviteDraft={inviteDraft}
              adjustmentMessage={adjustmentMessage}
              copied={copied}
              onCopy={copyText}
              selectedVenue={selectedVenueMatch}
            />
          )}

          {/* Keep an unapproved suggestion while the same itinerary is being inspected. */}
          {hasChosenPlan && tab !== 'plan' && tab !== 'options' && (
            <div hidden={tab !== 'adjust'} key={active.plan.id}>
              <AdjustPanel
                ranked={active}
                rankedPlans={allRankedPlans}
                intake={intake}
                venuesByPlan={adjustVenueByPlan}
                message={adjustmentMessage}
                onAdjust={setAdjustmentMessage}
                onSelect={setActiveId}
                onGoItinerary={() => openPlan()}
                onReviewVenue={() => setTab('venue')}
                selectedVenue={selectedVenueMatch}
                onOpenLate={() => setSheet('late')}
                onOpenExit={() => setSheet('exit')}
              />
            </div>
          )}

          {tab === 'venue' && (
            <VenueReviewPanel
              matches={venueSuggestions}
              planningArea={active.plan.neighborhoods[0] ?? intake.dateArea}
              selectedVenueId={selectedVenueMatch?.venue.id ?? ''}
              onSelect={selectVenue}
              onBack={() => setTab('adjust')}
              onGoItinerary={() => openPlan()}
            />
          )}

          {tab === 'alerts' && (
            <AlertsPanel
              ranked={active}
              intake={intake}
              selectedVenue={selectedVenueMatch}
              reminders={reminders}
              onOpenReminders={() => setSheet('reminders')}
              onOpenAssistant={() => setSheet('assistant')}
              onOpenExit={() => setSheet('exit')}
            />
          )}

          {tab === 'safety' && (
            <SafetyPanel ranked={active} intake={intake} selectedVenue={selectedVenueMatch} copied={copied} onCopy={copyText} onOpenExit={() => setSheet('exit')} />
          )}
        </div>

        {tab !== 'plan' && (
          <aside className={`context-column${tab === 'options' ? ' results-settings-only' : ''}`}>
            {tab !== 'options' && <PrivacyCard intake={intake} ranked={active} selectedVenue={selectedVenueMatch} />}
            {tab === 'alerts' && <ForecastCard ranked={active} intake={intake} />}
            <SettingsCard intake={intake} onChange={updateIntake} onClear={clearDemoData} />
          </aside>
        )}
      </section>

      {!sheet && hasChosenPlan && tab !== 'plan' && (
        <nav className="bottom-nav" aria-label="LumaDate navigation">
          {[
            ['itinerary', 'Itinerary'],
            ['adjust', 'Adjust'],
            ['alerts', 'Alerts'],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={tab === value || (value === 'adjust' && tab === 'venue') ? 'active' : ''}
              aria-current={tab === value || (value === 'adjust' && tab === 'venue') ? 'page' : undefined}
              onClick={() => setTab(value as Tab)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
        {copied && <div className="toast">{copied}</div>}
      </div>

      {sheet === 'booking' && <BookingSheet ranked={active} intake={intake} selectedVenue={selectedVenueMatch} onClose={() => setSheet(null)} />}
      {sheet === 'reminders' && (
        <ReminderSheet reminders={reminders} onChange={setReminders} onClose={() => setSheet(null)} />
      )}
      {sheet === 'late' && (
        <LateSheet
          ranked={active}
          intake={intake}
          selectedVenue={selectedVenueMatch}
          minutes={lateMinutes}
          onMinutes={setLateMinutes}
          copied={copied}
          onCopy={copyText}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'safety' && (
        <SafetySheet ranked={active} intake={intake} selectedVenue={selectedVenueMatch} copied={copied} onCopy={copyText} onClose={() => setSheet(null)} />
      )}
      {sheet === 'invite' && (
        <InviteSheet
          ranked={active}
          intake={intake}
          selectedVenue={selectedVenueMatch}
          inviteDraft={inviteDraft}
          onInviteDraft={setInviteDraft}
          copied={copied}
          onCopy={copyText}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'saved' && (
        <SavedSheet
          saved={saved}
          onOpen={(item) => {
            setActiveId(item.planId)
            if (item.venueId) {
              const selectedVenueByPlan = { ...selectedVenueByPlanRef.current, [item.planId]: item.venueId }
              const ownedByAi = { ...aiOwnedVenueByPlanRef.current }
              delete ownedByAi[item.planId]
              commitAiVenueSelectionState({ selectedVenueByPlan, ownedByAi })
            }
            setTab('itinerary')
            setHasChosenPlan(true)
            setSheet(null)
          }}
          onRemove={(id) => setSaved((current) => current.filter((item) => item.id !== id))}
          onClear={clearDemoData}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'assistant' && (
        <AssistantSheet ranked={active} intake={intake} selectedVenue={selectedVenueMatch} onClose={() => setSheet(null)} />
      )}
      {sheet === 'exit' && (
        <ExitPlanSheet
          ranked={active}
          intake={intake}
          selectedVenue={selectedVenueMatch}
          copied={copied}
          onCopy={copyText}
          onClose={() => setSheet(null)}
        />
      )}
      {acknowledgementOpen && (
        <AlphaAcknowledgementDialog
          checked={acknowledged}
          onChecked={setAcknowledged}
          onContinue={continueAcknowledgedAction}
          onClose={() => {
            pendingAcknowledgedActionRef.current = null
            setAcknowledgementOpen(false)
          }}
          returnFocus={entryTriggerRef.current}
        />
      )}
      <AlphaFooter />
    </main>
  )
}

function useModalBackgroundInert(backdropRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const backdrop = backdropRef.current
    const parent = backdrop?.parentElement
    if (!backdrop || !parent) return

    const siblings = [...parent.children].filter((child): child is HTMLElement => (
      child instanceof HTMLElement && child !== backdrop
    ))
    const previous = siblings.map((element) => ({
      element,
      inert: element.inert,
      ariaHidden: element.getAttribute('aria-hidden'),
    }))

    siblings.forEach((element) => {
      element.inert = true
      element.setAttribute('aria-hidden', 'true')
    })

    return () => {
      previous.forEach(({ element, inert, ariaHidden }) => {
        element.inert = inert
        if (ariaHidden === null) element.removeAttribute('aria-hidden')
        else element.setAttribute('aria-hidden', ariaHidden)
      })
    }
  }, [backdropRef])
}

function AlphaAcknowledgementDialog({
  checked,
  onChecked,
  onContinue,
  onClose,
  returnFocus,
}: {
  checked: boolean
  onChecked: (checked: boolean) => void
  onContinue: () => void
  onClose: () => void
  returnFocus: HTMLButtonElement | null
}) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const checkboxRef = useRef<HTMLInputElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useModalBackgroundInert(backdropRef)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      )]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    checkboxRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      returnFocus?.focus()
    }
  }, [returnFocus])

  return (
    <div ref={backdropRef} className="limits-backdrop">
      <section
        ref={dialogRef}
        className="limits-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="limits-title"
      >
        <div className="section-heading compact-heading">
          <span className="eyebrow">Portland controlled alpha</span>
          <h2 id="limits-title">Before you continue</h2>
          <p>LumaDate is a Portland planning alpha.</p>
        </div>
        <ul className="limits-list">
          <li>Use a city or neighborhood, never a private street address.</li>
          <li>We curate venues, but you must verify hours, menus, prices, routes, and availability.</li>
          <li>LumaDate does not book, reserve, pay, message, or call.</li>
        </ul>
        <label className="limits-check">
          <input
            ref={checkboxRef}
            type="checkbox"
            checked={checked}
            onChange={(event) => onChecked(event.target.checked)}
          />
          <span>I understand this is an alpha and I will verify details before relying on a plan.</span>
        </label>
        <div className="limits-actions">
          <button type="button" className="ghost" onClick={onClose}>Go back</button>
          <button type="button" className="primary" disabled={!checked} onClick={onContinue}>Continue</button>
        </div>
      </section>
    </div>
  )
}

function AlphaFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer className="alpha-footer">
      {!compact && <span>Portland controlled alpha. Plans use demonstration data and provider handoffs.</span>}
      <nav aria-label="Alpha information">
        <a href="./">Quick planner</a>
        <a href="privacy.html">Privacy</a>
        <a href="terms.html">Terms</a>
        <a href="support.html">Support</a>
        <a href="feedback.html">Feedback</a>
      </nav>
    </footer>
  )
}

function IntakeWizard({
  intake,
  onChange,
  onMeetupStyle,
  onToggleActivity,
  onToggleMood,
  onToggleAvoid,
  onGenerate,
}: {
  intake: Intake
  onChange: <K extends keyof Intake>(key: K, value: Intake[K]) => void
  onMeetupStyle: (value: MeetupStyle) => void
  onToggleActivity: (value: string) => void
  onToggleMood: (value: string) => void
  onToggleAvoid: (value: string) => void
  onGenerate: (trigger: HTMLButtonElement) => void
}) {
  const [step, setStep] = useState(0)
  const [customBudget, setCustomBudget] = useState(!budgetOptions.some((option) => option.value === intake.budgetMax))
  const [customDateTime, setCustomDateTime] = useState(false)
  const [showFoodLimits, setShowFoodLimits] = useState(false)
  const [locationNotice, setLocationNotice] = useState('')
  const [selectedDatePreset, setSelectedDatePreset] = useState<string | null>(() => inferDatePreset(intake.dateStart))
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const previousStepRef = useRef(step)
  const steps = ['Where + time', 'Vibe + budget', 'Personal clue', 'Review']
  const isLastStep = step === steps.length - 1
  const selectedAvoids = intake.mustAvoid
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  const durationIndex = Math.max(0, durationOptions.findIndex((option) => option.mode === intake.endMode))

  useEffect(() => {
    if (previousStepRef.current !== step) {
      previousStepRef.current = step
      window.requestAnimationFrame(() => stepHeadingRef.current?.focus())
    }
  }, [step])

  function nextStep() {
    if (step === 0 && looksLikeStreetAddress(intake.startLocation)) {
      onChange('startLocation', 'Portland, OR')
      setLocationNotice('For privacy, use a city or neighborhood only. We replaced the street address with Portland, OR.')
      return
    }
    if (step === 0 && !intake.dateStart) applyDatePreset(0)
    setStep((current) => Math.min(current + 1, steps.length - 1))
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
  }

  function previousStep() {
    setStep((current) => Math.max(current - 1, 0))
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
  }

  function addClue(clue: string) {
    const current = intake.dateEnjoysText.trim()
    const alreadyIncluded = current.toLowerCase().includes(clue.toLowerCase())
    if (alreadyIncluded) return
    onChange('dateEnjoysText', current ? `${current}, ${clue}` : clue)
  }

  function buildPlan(event: ReactMouseEvent<HTMLButtonElement>) {
    // Keep the review step and its trigger mounted until consent succeeds.
    onGenerate(event.currentTarget)
  }

  function applyDatePreset(preset: DatePresetValue) {
    const option = datePresetOptions.find(([, value]) => value === preset)
    const next = dateWindow(new Date(), preset)
    onChange('dateStart', next.dateStart)
    onChange('dateEnd', next.dateEnd)
    setSelectedDatePreset(option?.[0] ?? null)
    setCustomDateTime(false)
  }

  function applyDuration(mode: EndMode, minutes: number) {
    onChange('endMode', mode)
    if (mode !== 'open_ended') {
      const end = new Date(intake.dateStart)
      end.setMinutes(end.getMinutes() + minutes)
      onChange('dateEnd', toDateTimeLocal(end))
    }
  }

  return (
    <section className="surface intake-wizard">
      <div className="section-heading">
        <span className="eyebrow">Planning flow</span>
          <h2 ref={stepHeadingRef} tabIndex={-1}>{wizardTitles[step]}</h2>
          <p>{wizardCopy[step]}</p>
        </div>

      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        Step {step + 1} of {steps.length}: {wizardTitles[step]}
      </span>

      <WizardProgress labels={steps} activeStep={step} onEdit={setStep} nextTitle={wizardTitles[step + 1]} />

      {step === 0 && (
        <div className="wizard-step">
          <div className="step-section-heading">
            <span className="eyebrow">Where</span>
            <h3>Choose a public planning area.</h3>
          </div>
          <div className="form-grid">
            <label>
              Starting area
              <input
                value={intake.startLocation}
                aria-describedby="starting-area-help starting-area-notice"
                onChange={(event) => {
                  setLocationNotice('')
                  onChange('startLocation', event.target.value)
                }}
                placeholder="City or neighborhood"
                autoComplete="off"
              />
              <small id="starting-area-help">City or neighborhood only, never a street address.</small>
              {locationNotice && (
                <span id="starting-area-notice" className="privacy-correction" role="alert">
                  {locationNotice}
                </span>
              )}
            </label>
            <label>
              Planning area
              <select value={intake.dateArea} onChange={(event) => onChange('dateArea', event.target.value)}>
                {portlandAreaOptions.map((area) => <option key={area} value={area}>{area}</option>)}
              </select>
            </label>
          </div>
          <p className="privacy-status"><strong>Private origin hidden</strong> Shared plans only show public Portland places.</p>
          <details className="advanced-section progressive-options">
            <summary>More meet-up and travel options</summary>
            <div className="choice-grid" aria-label="Meet-up style">
              {(Object.keys(meetupStyleLabels) as MeetupStyle[]).map((style) => (
                <button
                  type="button"
                  key={style}
                  className={intake.meetupStyle === style ? 'choice-card selected' : 'choice-card'}
                  aria-pressed={intake.meetupStyle === style}
                  onClick={() => onMeetupStyle(style)}
                >
                  <strong>{meetupStyleLabels[style]}</strong>
                  {style === 'neutral_public' && <em className="recommended-badge">Recommended for first dates</em>}
                  <span>{meetupHelperText[style]}</span>
                </button>
              ))}
            </div>
            <div className="form-grid single-control-grid">
              <label>
                Transportation
                <select value={intake.transportMode} onChange={(event) => onChange('transportMode', event.target.value)}>
                  <option value="driving">Driving</option>
                  <option value="rideshare">Rideshare</option>
                  <option value="transit">Transit</option>
                  <option value="walking">Walking</option>
                  <option value="biking">Biking</option>
                </select>
              </label>
            </div>
          </details>
        </div>
      )}

      {step === 0 && (
        <div className="wizard-step">
          <div className="step-section-heading">
            <span className="eyebrow">When</span>
            <h3>Set a rough time and duration.</h3>
          </div>
          <div className="segmented three-up" role="group" aria-label="Date presets">
            {datePresetOptions.map(([label, offset]) => (
              <button
                type="button"
                key={label}
                className={selectedDatePreset === label ? 'active' : ''}
                aria-pressed={selectedDatePreset === label}
                onClick={() => applyDatePreset(offset)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="segmented five-up" role="radiogroup" aria-label="Date stage">
            {(Object.keys(dateStageLabels) as DateStage[]).map((stage) => (
              <button
                type="button"
                role="radio"
                key={stage}
                className={intake.dateStage === stage ? 'active' : ''}
                aria-checked={intake.dateStage === stage}
                onClick={() => onChange('dateStage', stage)}
              >
                {dateStageLabels[stage]}
              </button>
            ))}
          </div>
          <label className="duration-control">
            <span className="duration-heading">
              <strong>Duration</strong>
              <output>{durationOptions[durationIndex].label}</output>
            </span>
            <input
              type="range"
              min="0"
              max="2"
              step="1"
              value={durationIndex}
              aria-label="Date duration"
              aria-valuetext={durationOptions[durationIndex].label}
              onChange={(event) => {
                const setting = durationSettingFor(Number(event.target.value))
                applyDuration(setting.mode, setting.minutes)
              }}
            />
            <span className="duration-scale" aria-hidden="true">
              {durationOptions.map((option, index) => (
                <span className={durationIndex === index ? 'active' : ''} key={option.label}>{option.label}</span>
              ))}
            </span>
          </label>
          <button type="button" className="ghost wide" onClick={() => setCustomDateTime((current) => !current)}>
            {customDateTime ? 'Hide exact date/time' : 'Pick exact date/time'}
          </button>
          {customDateTime && (
            <div className="form-grid">
              <label>
                Start time
                <input type="datetime-local" value={intake.dateStart} onChange={(event) => {
                  setSelectedDatePreset(null)
                  onChange('dateStart', event.target.value)
                }} />
              </label>
              {intake.endMode !== 'open_ended' ? (
                <label>
                  End time
                  <input type="datetime-local" value={intake.dateEnd} onChange={(event) => onChange('dateEnd', event.target.value)} />
                </label>
              ) : (
                <p className="privacy-note">Open-ended means LumaDate will keep low-pressure extensions and safe exits ready.</p>
              )}
            </div>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="wizard-step">
          <div className="step-section-heading">
            <span className="eyebrow">Vibe</span>
            <h3>What should the date feel like?</h3>
          </div>
          <div className="chip-cloud" aria-label="Mood">
            {moodOptions.map((option) => (
              <button
                type="button"
                key={option}
                className={intake.moodTypes.includes(option) ? 'chip selected' : 'chip'}
                aria-pressed={intake.moodTypes.includes(option)}
                onClick={() => onToggleMood(option)}
              >
                {option}
              </button>
            ))}
          </div>
          <details className="advanced-section progressive-options">
            <summary>More vibe and weather options</summary>
          <div className="segmented" role="radiogroup" aria-label="Indoor or outdoor">
            {(Object.keys(indoorOutdoorLabels) as Intake['indoorOutdoor'][]).map((preference) => (
              <button
                type="button"
                role="radio"
                key={preference}
                className={intake.indoorOutdoor === preference ? 'active' : ''}
                aria-checked={intake.indoorOutdoor === preference}
                onClick={() => onChange('indoorOutdoor', preference)}
              >
                {indoorOutdoorLabels[preference]}
              </button>
            ))}
          </div>
          <div className="form-grid">
            <label>
              Crowd: {intake.crowdComfort}/5
              <input
                type="range"
                min="1"
                max="5"
                value={intake.crowdComfort}
                onChange={(event) => onChange('crowdComfort', Number(event.target.value))}
              />
              <span className="range-labels"><span>Quiet</span><span>Lively</span></span>
            </label>
            <label>
              Energy level: {intake.energyLevel}/5
              <input
                type="range"
                min="1"
                max="5"
                value={intake.energyLevel}
                onChange={(event) => onChange('energyLevel', Number(event.target.value))}
              />
              <span className="range-labels"><span>Chill</span><span>Active</span></span>
            </label>
            <label>
              Date tone: {intake.romanceLevel}/5
              <input
                type="range"
                min="1"
                max="5"
                value={intake.romanceLevel}
                onChange={(event) => onChange('romanceLevel', Number(event.target.value))}
              />
              <span className="range-labels"><span>Casual</span><span>Intentional</span></span>
            </label>
          </div>
          </details>
        </div>
      )}

      {step === 1 && (
        <div className="wizard-step">
          <div className="step-section-heading">
            <span className="eyebrow">Budget</span>
            <h3>Set the total-date comfort range.</h3>
          </div>
          <div className="segmented three-up" role="radiogroup" aria-label="Food wanted">
            {(['yes', 'maybe', 'no'] as Intake['foodWanted'][]).map((value) => (
              <button
                type="button"
                role="radio"
                key={value}
                className={intake.foodWanted === value ? 'active' : ''}
                aria-checked={intake.foodWanted === value}
                onClick={() => onChange('foodWanted', value)}
              >
                {foodWantedLabels[value]}
              </button>
            ))}
          </div>
          <div className="budget-guide">
            <div className="inline-heading">
              <span className="eyebrow">Budget guide</span>
              <p>LumaDate uses this as a private planning guide. It is not shown to your date.</p>
            </div>
            <div className="budget-card-grid" aria-label="Budget guide">
              {budgetOptions.map((option) => (
                <button
                  type="button"
                  key={option.label}
                  className={!customBudget && intake.budgetMax === option.value ? 'budget-card selected' : 'budget-card'}
                  aria-pressed={!customBudget && intake.budgetMax === option.value}
                  onClick={() => {
                    setCustomBudget(false)
                    onChange('budgetMax', option.value)
                  }}
                >
                  <strong>{option.label}</strong>
                  <span>{option.range}</span>
                  <small>{option.description}</small>
                </button>
              ))}
              <button
                type="button"
                className={customBudget ? 'budget-card selected' : 'budget-card'}
                aria-pressed={customBudget}
                onClick={() => setCustomBudget(true)}
              >
                <strong>Custom max</strong>
                <span>Set my own limit</span>
                <small>Use exact control when the presets do not fit.</small>
              </button>
            </div>
            {customBudget && (
              <label className="custom-budget-control">
                Plan around: up to {formatMoney(intake.budgetMax)} total for the date
                <input
                  type="range"
                  min="20"
                  max="250"
                  step="5"
                  value={intake.budgetMax}
                  onChange={(event) => onChange('budgetMax', Number(event.target.value))}
                />
              </label>
            )}
          </div>
          <button type="button" className="ghost wide" onClick={() => setShowFoodLimits((current) => !current)}>
            {showFoodLimits ? 'Hide dietary and avoid limits' : 'Add dietary/alcohol/avoid limits'}
          </button>
          {showFoodLimits && (
            <div className="advanced-section">
              <div className="form-grid">
                <label>
                  Cuisine likes
                  <input value={intake.cuisineLikes} onChange={(event) => onChange('cuisineLikes', event.target.value)} />
                </label>
                <label>
                  Dietary limits
                  <input value={intake.dietaryLimits} onChange={(event) => onChange('dietaryLimits', event.target.value)} />
                </label>
                <label>
                  Alcohol preference
                  <select
                    value={intake.alcoholPreference}
                    onChange={(event) => onChange('alcoholPreference', event.target.value as Intake['alcoholPreference'])}
                  >
                    <option value="alcohol_ok">Alcohol okay</option>
                    <option value="no_alcohol">No alcohol</option>
                    <option value="mocktail_friendly">Mocktail-friendly</option>
                    <option value="avoid_bars">Avoid bars</option>
                  </select>
                </label>
              </div>
              <div className="chip-cloud" aria-label="Must avoid quick picks">
                {avoidOptions.map((option) => (
                  <button
                    type="button"
                    key={option}
                    className={selectedAvoids.includes(option) ? 'chip selected' : 'chip'}
                    aria-pressed={selectedAvoids.includes(option)}
                    onClick={() => onToggleAvoid(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <label>
                Anything else to avoid?
                <input value={intake.mustAvoid} onChange={(event) => onChange('mustAvoid', event.target.value)} />
              </label>
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="wizard-step likes-step">
          <div className="selected-summary">
            <strong>Selected</strong>
            <span>
              {[...intake.activityTypes, ...intake.moodTypes].slice(0, 8).map(cleanLabel).join(', ') || 'Use the Portland defaults or add a few clues.'}
            </span>
          </div>
          <div className="preference-accordion" aria-label="Preference categories">
            {preferenceGroups.map((group) => (
              <details key={group.title}>
                <summary>{group.title}</summary>
                <div className="chip-cloud compact-chip-cloud">
                  {group.items.map((option) => {
                    const isMood = group.title === 'Date mood'
                    const selected = isMood ? intake.moodTypes.includes(option) : intake.activityTypes.includes(option)
                    return (
                      <button
                        type="button"
                        key={option}
                        className={selected ? 'chip selected' : 'chip'}
                        aria-pressed={selected}
                        onClick={() => (isMood ? onToggleMood(option) : onToggleActivity(option))}
                      >
                        {cleanLabel(option)}
                      </button>
                    )
                  })}
                </div>
              </details>
            ))}
          </div>
          <label>
            What have they told you they enjoy?
            <textarea
              value={intake.dateEnjoysText}
              onChange={(event) => onChange('dateEnjoysText', event.target.value)}
              placeholder="They said they like jazz, sushi, bookstores, quiet places."
            />
          </label>
          <div className="chip-cloud" aria-label="Quick-add clues">
            {clueOptions.slice(0, 6).map((option) => (
              <button type="button" key={option} className="chip quick-chip" onClick={() => addClue(option)}>
                + {option}
              </button>
            ))}
          </div>
          <label>
            What do you enjoy?
            <textarea
              value={intake.userEnjoysText}
              onChange={(event) => onChange('userEnjoysText', event.target.value)}
              placeholder="I like good food, music, and dates that can extend naturally."
            />
          </label>
          <label>
            Must avoid
            <input value={intake.mustAvoid} onChange={(event) => onChange('mustAvoid', event.target.value)} />
          </label>
          <p className="privacy-note">If you only know one thing, type it. LumaDate can work with clues.</p>
        </div>
      )}

      {step === 3 && (
        <ReviewGenerateStep intake={intake} onEdit={setStep} onChange={onChange} />
      )}

      <div className="wizard-actions">
        <button type="button" className="ghost" onClick={previousStep} disabled={step === 0}>
          Back
        </button>
        <button type="button" className="primary" onClick={isLastStep ? buildPlan : nextStep}>
          {isLastStep ? 'Generate options' : 'Next'}
        </button>
      </div>
    </section>
  )
}

const wizardTitles = [
  'Where and when?',
  'Vibe and budget.',
  'What do they like?',
  'Review the plan brief.',
]

const wizardCopy = [
  'Choose the public area and rough timing. The defaults handle the rest.',
  'Pick the feel and total budget. Fine-tuning is optional.',
  'One clue is enough to make the plan personal.',
  'Check the essentials, then see your Portland matches.',
]

const meetupHelperText: Record<MeetupStyle, string> = {
  meeting_there: 'Best when both people handle their own travel.',
  i_pick_up: 'Keep private addresses out of shared plan text.',
  they_pick_up: 'Still keep the invite centered on a public area.',
  fair_midpoint: 'Balance travel between both general areas.',
  neutral_public: 'Good default for first-date safety.',
}

function WizardProgress({
  labels,
  activeStep,
  onEdit,
  nextTitle,
}: {
  labels: string[]
  activeStep: number
  onEdit: (step: number) => void
  nextTitle?: string
}) {
  const progress = labels.length > 1 ? `${(activeStep / (labels.length - 1)) * 100}%` : '0%'

  return (
    <div className="wizard-progress-wrap">
      <div className="wizard-progress-meta">
        <span>Step {activeStep + 1} of {labels.length}</span>
        <strong>{nextTitle ? `Next: ${nextTitle}` : 'Ready to build your plan.'}</strong>
      </div>
      <div className="wizard-progress" aria-label="Planning progress" style={{ '--progress': progress, '--step-count': labels.length } as React.CSSProperties}>
        {labels.map((label, index) => {
          const state = index < activeStep ? 'done' : index === activeStep ? 'active' : 'future'
          return (
            <button
              type="button"
              key={label}
              className={state}
              aria-current={state === 'active' ? 'step' : undefined}
              aria-label={`${label}, ${state === 'done' ? 'completed' : state === 'active' ? 'current step' : 'upcoming step'}`}
              disabled={state === 'future'}
              onClick={() => state !== 'future' && onEdit(index)}
            >
              <span aria-hidden="true">{state === 'done' ? '✓' : index + 1}</span>
              <strong>{label}</strong>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ReviewGenerateStep({
  intake,
  onEdit,
  onChange,
}: {
  intake: Intake
  onEdit: (step: number) => void
  onChange: <K extends keyof Intake>(key: K, value: Intake[K]) => void
}) {
  const moodSummary = intake.moodTypes.join(', ') || 'Flexible'
  const activitySummary = intake.activityTypes.slice(0, 4).map(cleanLabel).join(', ')
  const reviewRows = [
    ['Where', 0, `${meetupStyleLabels[intake.meetupStyle]} by ${intake.transportMode} in ${intake.dateArea}.`],
    ['Time', 0, `${dateStageLabels[intake.dateStage]} on ${formatPlanDate(intake.dateStart)} at ${offsetTime(intake.dateStart, 0)} with ${durationSummary(intake)} planned.`],
    ['Vibe', 1, activitySummary ? `${moodSummary} with ${activitySummary}.` : `${moodSummary}.`],
    ['Budget', 1, budgetSummary(intake)],
    ['Food', 1, `${intake.foodWanted === 'no' ? 'No food needed' : `Food: ${intake.cuisineLikes || 'open'}`}; ${alcoholLabels[intake.alcoholPreference]}.`],
    ['What they enjoy', 2, intake.dateEnjoysText || 'No personal notes yet.'],
  ] as const

  return (
    <div className="wizard-step review-step">
      <div className="review-summary">
        <span className="eyebrow">Plan brief</span>
        <h3>{summarizeDatePlan(intake)}</h3>
        <p className="review-interests"><strong>Interests:</strong> {summarizeInterests(intake)}</p>
        <p>LumaDate will weigh the brief, public places, and easy backups before ranking plans.</p>
      </div>
      <div className="review-grid">
        {reviewRows.map(([title, editStep, value]) => (
          <article className="review-card" key={title}>
            <div>
              <strong>{title}</strong>
              <p>{value}</p>
            </div>
            <button type="button" className="ghost" onClick={() => onEdit(editStep)}>
              Edit
            </button>
          </article>
        ))}
      </div>
      <details className="advanced-section progressive-options review-safety-options">
        <summary>Safety and sharing options</summary>
        <div className="choice-grid" aria-label="Safety and comfort settings">
          <button
            type="button"
            className={intake.firstDateSafeMode ? 'choice-card selected safety-choice' : 'choice-card safety-choice'}
            aria-pressed={intake.firstDateSafeMode}
            onClick={() => onChange('firstDateSafeMode', !intake.firstDateSafeMode)}
          >
            <strong>{intake.firstDateSafeMode ? 'On: ' : ''}First-date safe mode</strong>
            <span>Favor public, easy-exit, conversation-friendly places.</span>
          </button>
          <button
            type="button"
            className={intake.safetyShareEnabled ? 'choice-card selected safety-choice' : 'choice-card safety-choice'}
            aria-pressed={intake.safetyShareEnabled}
            onClick={() => onChange('safetyShareEnabled', !intake.safetyShareEnabled)}
          >
            <strong>{intake.safetyShareEnabled ? 'On: ' : ''}Create a shareable safety note</strong>
            <span>Create copyable public plan details for a trusted contact.</span>
          </button>
        </div>
        <p className="privacy-status"><strong>Private origin hidden</strong> Safety text includes public stops only.</p>
      </details>
    </div>
  )
}

function ResultsPanel({
  rankedPlans,
  intake,
  aiComposition,
  chosenPlanId,
  venuesByPlan,
  selectedVenueByPlan,
  saved,
  onChoose,
  onSave,
}: {
  rankedPlans: RankedPlan[]
  intake: Intake
  aiComposition: AiItineraryComposition | null
  chosenPlanId: string | null
  venuesByPlan: Record<string, CuratedVenueMatch[]>
  selectedVenueByPlan: Record<string, string>
  saved: SavedItinerary[]
  onChoose: (ranked: RankedPlan, trigger: HTMLButtonElement) => void
  onSave: (ranked: RankedPlan, trigger: HTMLButtonElement) => void
}) {
  const applicationDecision = aiComposition ? aiCompositionApplicationDecision(aiComposition) : null
  const disclosure = applicationDecision?.disclosure ?? null
  const indexedPlans = rankedPlans.map((ranked, index) => ({ ranked, index }))
  const matchingPlans = indexedPlans.filter(({ ranked }) => ranked.areaMatch && ranked.budgetFits)
  const alternativePlans = indexedPlans.filter(({ ranked }) => !ranked.areaMatch || !ranked.budgetFits)

  function renderPlanCard(ranked: RankedPlan, originalIndex: number, alternative: boolean) {
    const venues = venuesByPlan[ranked.plan.id] ?? []
    const venue = venues.find((match) => match.venue.id === selectedVenueByPlan[ranked.plan.id])
      ?? automaticVenueForPlan(ranked.plan, venues, curatedVenueAreaForPlan(intake, ranked.plan))
    const canonical = canonicalPlanFor(ranked, intake, venue)
    const composedPlan = applicationDecision?.displayedPlans.find((plan) => plan.planId === ranked.plan.id)
    const isSaved = saved.some((item) => (
      item.planId === ranked.plan.id && (item.venueId ?? '') === (venue?.venue.id ?? '')
    ))
    const isChosen = chosenPlanId === ranked.plan.id
    const isAiPreviewPick = !chosenPlanId && applicationDecision?.activePlanId === ranked.plan.id
    const matchPosition = matchingPlans.findIndex((item) => item.ranked.plan.id === ranked.plan.id) + 1

    return (
      <article
        key={ranked.plan.id}
        className={`result-card${alternative ? ' alternative' : ''}${isChosen ? ' selected' : ''}${isAiPreviewPick ? ' ai-preview-pick' : ''}`}
        data-plan-id={ranked.plan.id}
        data-venue-id={venue?.venue.id ?? ''}
        data-ai-venue-id={composedPlan?.venueId ?? ''}
      >
        <div className="result-card-heading">
          <span className="score">{alternative ? 'Nearby alternative' : `#${matchPosition} Best match`}</span>
          {isChosen && <span className="selected-plan-note">Chosen plan</span>}
          {isAiPreviewPick && <span className="selected-plan-note">AI preview pick</span>}
        </div>
        <h3>{ranked.plan.title}</h3>
        <p>{ranked.plan.shortPitch}</p>
        <dl className="result-meta">
          <div><dt>Plan anchor</dt><dd>{canonical.anchorPlace?.name ?? primaryAnchor(ranked.plan, canonical.meetArea)}</dd></div>
          <div><dt>Area</dt><dd>{canonical.meetArea}</dd></div>
          <div><dt>Cost</dt><dd>{formatCostRange(ranked.plan.estimatedCostTotal)}</dd></div>
          <div><dt>Duration</dt><dd>{formatDuration(ranked.plan.estimatedDurationMinutes)}</dd></div>
        </dl>
        {ranked.warnings.length > 0 && (
          <div className="result-warnings" aria-label="Plan tradeoffs">
            {ranked.warnings.map((warning) => <span key={warning}>{warning}</span>)}
          </div>
        )}
        <div className="result-card-actions">
          <button type="button" className="primary" onClick={(event) => onChoose(ranked, event.currentTarget)}>
            Choose this plan
          </button>
          <button type="button" className="secondary" disabled={isSaved} onClick={(event) => onSave(ranked, event.currentTarget)}>
            {isSaved ? 'Saved' : 'Save'}
          </button>
        </div>
        <details className="result-details">
          <summary>View details</summary>
          <p className="result-reason">{composedPlan ? reasonCodesToCopy(composedPlan.reasonCodes) : ranked.reasons[0] ?? 'A practical Portland option for this brief.'}</p>
          <p>{ranked.crowdBackup}</p>
          <small>Original ranking position: {originalIndex + 1} of {rankedPlans.length}.</small>
        </details>
      </article>
    )
  }

  return (
    <section className="surface">
      <div className="section-heading">
        <span className="eyebrow">Portland plan options</span>
        <h2>{matchingPlans.length === 1 ? "Here's the strongest match for your request." : `${matchingPlans.length} strong matches for your request.`}</h2>
        <p>
          {alternativePlans.length > 0
            ? `We also found ${alternativePlans.length} nearby ${alternativePlans.length === 1 ? 'alternative' : 'alternatives'} if you are flexible.`
            : 'Every option shown fits the selected area and budget.'}
        </p>
      </div>
      {aiComposition && disclosure && (
        <div
          className="itinerary-verification-note ai-composition-note"
          role="status"
          aria-label="AI composition summary"
          data-primary-plan-id={applicationDecision?.activePlanId ?? ''}
        >
          <span className="eyebrow">{disclosure.eyebrow}</span>
          <strong>{disclosure.title}</strong>
          <p>{disclosure.detail}</p>
        </div>
      )}
      <div className="alpha-plan-ribbon">Curated Portland suggestions. Verify current hours, routes, prices, and availability.</div>
      {matchingPlans.length > 0 && (
        <section className="result-group" aria-labelledby="best-matches-heading">
          <div className="result-group-heading">
            <span className="eyebrow">Fits area and budget</span>
            <h3 id="best-matches-heading">Best matches for your request</h3>
          </div>
          <div className="result-list">
            {matchingPlans.map(({ ranked, index }) => renderPlanCard(ranked, index, false))}
          </div>
        </section>
      )}
      {alternativePlans.length > 0 && (
        <section className="result-group alternatives" aria-labelledby="nearby-alternatives-heading">
          <div className="result-group-heading">
            <span className="eyebrow">Flexible options</span>
            <h3 id="nearby-alternatives-heading">Explore nearby alternatives</h3>
            <p>These options break at least one area or budget preference. The tradeoff stays visible.</p>
          </div>
          <div className="result-list">
            {alternativePlans.map(({ ranked, index }) => renderPlanCard(ranked, index, true))}
          </div>
        </section>
      )}
    </section>
  )
}

function VenueReviewPanel({
  matches,
  planningArea,
  selectedVenueId,
  onSelect,
  onBack,
  onGoItinerary,
}: {
  matches: CuratedVenueMatch[]
  planningArea: string
  selectedVenueId: string
  onSelect: (id: string) => void
  onBack: () => void
  onGoItinerary: () => void
}) {
  const hasSameAreaMatch = matches.some(({ venue }) => venue.area === planningArea)
  const orderedMatches = [...matches].sort((a, b) => {
    if (a.venue.id === selectedVenueId) return -1
    if (b.venue.id === selectedVenueId) return 1
    return 0
  })

  return (
    <section className="surface venue-review" aria-labelledby="curated-venue-title">
      <button type="button" className="ghost venue-back" onClick={onBack}>Back to adjustments</button>
      <div className="section-heading">
        <span className="eyebrow">Review or change venue</span>
        <h2 id="curated-venue-title">Keep the recommended place or choose a nearby fit.</h2>
        <p className="curation-disclaimer">
          <strong>Static curation.</strong> Ranked from {recommendablePortlandVenues.length} researched Portland venues.
          Verify current hours, menus, prices, reviews, routes, and availability.
        </p>
        {!hasSameAreaMatch && (
          <p className="venue-coverage-note">
            No same-area seed is available for {planningArea} yet. Showing broader Portland matches.
          </p>
        )}
      </div>
      {matches.length ? (
        <div className="curated-venue-grid venue-review-grid">
          {orderedMatches.map((match, index) => (
            <CuratedVenueCard
              key={match.venue.id}
              match={match}
              selected={match.venue.id === selectedVenueId}
              onSelect={onSelect}
              label={index === 0 ? 'Selected venue' : 'Alternative'}
            />
          ))}
        </div>
      ) : (
        <p className="empty">No curated venue fits every avoid rule. Edit the brief to see safe alternatives.</p>
      )}
      <button type="button" className="primary wide" onClick={onGoItinerary}>Return to itinerary</button>
    </section>
  )
}

function CuratedVenueCard({
  match: { venue, reason },
  selected,
  onSelect,
  label,
}: {
  match: CuratedVenueMatch
  selected: boolean
  onSelect: (id: string) => void
  label?: string
}) {
  const backup = findVenueBackup(venue)
  const pairing = findAreaPairing(venue)
  const evidenceUrl = venue.sourceUrls.find((url) => url !== venue.websiteUrl)
  const specialCaution = venue.verificationCaution
    && !venue.verificationCaution.startsWith('Curated static record.')

  return (
    <article className={selected ? 'curated-venue-card selected' : 'curated-venue-card'}>
      <div>
        {label && <span className="venue-card-label">{label}</span>}
        <span className="venue-kind">
          {venue.kind} · {venue.curationTier === 'editorial-consensus'
            ? 'multi-list consensus'
            : venue.curationTier === 'founder-seed'
              ? 'founder seed'
              : venue.curationTier === 'official-verified'
                ? 'first-party verified'
                : venue.curationTier === 'official-public' ? 'official-source destination' : 'current guide'}
        </span>
        <strong>{venue.name}</strong>
        <small>{venue.neighborhood} · {'$'.repeat(venue.priceTierEstimate)} editorial estimate</small>
      </div>
      <p>{venue.summary}</p>
      <span className="venue-match-reason">{reason}</span>
      {specialCaution && <p className="venue-specific-caution">{specialCaution}</p>}
      <div className="venue-flex-options">
        {backup && <small><strong>Backup:</strong> {backup.name}</small>}
        {pairing && (
          <small>
            <strong>Pair with:</strong>{' '}
            <a href={pairing.mapsUrl} target="_blank" rel="noreferrer">{pairing.name}</a>
          </small>
        )}
      </div>
      <small>Researched {venue.verifiedAt}. Verify directly before leaving.</small>
      <details className="venue-evidence">
        <summary>Why this evidence tier</summary>
        <p>{venue.popularityBasis}</p>
        {evidenceUrl && <a href={evidenceUrl} target="_blank" rel="noreferrer">Open supporting source</a>}
      </details>
      <div className="place-actions">
        <button
          type="button"
          className={selected ? 'secondary' : 'primary'}
          aria-pressed={selected}
          onClick={() => onSelect(venue.id)}
        >
          {selected ? 'Selected venue' : 'Use this venue'}
        </button>
        <a className="link-button" href={venue.mapsUrl} target="_blank" rel="noreferrer">
          Open map
        </a>
        {venue.websiteUrl && (
          <a className="ghost link-button" href={venue.websiteUrl} target="_blank" rel="noreferrer">
            Official site
          </a>
        )}
        <a className="ghost link-button" href={venue.reviewUrl} target="_blank" rel="noreferrer">
          Read current reviews
        </a>
      </div>
    </article>
  )
}

function ItineraryPanel({
  ranked,
  intake,
  onOpenSheet,
  onGoAdjust,
  onCompare,
  inviteDraft,
  adjustmentMessage,
  copied,
  onCopy,
  selectedVenue,
}: {
  ranked: RankedPlan
  intake: Intake
  onOpenSheet: (sheet: Sheet) => void
  onGoAdjust: () => void
  onCompare: () => void
  inviteDraft: string
  adjustmentMessage: string
  copied: string
  onCopy: (label: string, text: string, selector?: string) => void
  selectedVenue?: CuratedVenueMatch
}) {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  const inviteText = inviteTextFor(ranked, intake, inviteDraft, selectedVenue)

  return (
    <section
      className="surface itinerary"
      tabIndex={-1}
      data-plan-id={canonical.planId}
      data-venue-id={selectedVenue?.venue.id ?? ''}
    >
      <PlanSummaryCard
        ranked={ranked}
        intake={intake}
        selectedVenue={selectedVenue}
      />

      {adjustmentMessage && <p className="adjustment-banner">{adjustmentMessage}</p>}
      <div className="itinerary-verification-note">
        Curated venue and timing estimates are not live. Verify the place, route, hours, and availability before leaving.
      </div>

      <div className="timeline">
        {canonical.stops.map((step) => (
          <div className="timeline-row" key={step.id}>
            <time>{offsetTime(intake.dateStart, step.timeOffsetMinutes)}</time>
            <div>
              <strong>{step.title}</strong>
              {step.place && (
                <span className="timeline-place">
                  {step.place.name} · {step.place.neighborhood}
                </span>
              )}
              <p>{step.description}</p>
              {step.place?.mapsLink && (
                <a className="inline-link" href={step.place.mapsLink} target="_blank" rel="noreferrer">
                  Verify this stop in Maps
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="itinerary-primary-actions">
        <button type="button" className="primary" onClick={() => onCopy('Invite copied', inviteText)}>
          {copied === 'Invite copied' ? 'Copied' : 'Copy invite'}
        </button>
        {canonical.anchorPlace?.mapsLink ? (
          <a className="secondary link-button" href={canonical.anchorPlace.mapsLink} target="_blank" rel="noreferrer">
            Open anchor in Maps
          </a>
        ) : (
          <button type="button" className="secondary" onClick={() => onOpenSheet('booking')}>
            Open map / verify place
          </button>
        )}
        {intake.safetyShareEnabled && (
          <button type="button" className="secondary" onClick={() => onOpenSheet('safety')}>
            Safety share
          </button>
        )}
      </div>

      <div className="itinerary-secondary-actions">
        <button type="button" className="secondary" onClick={onGoAdjust}>Adjust plan</button>
        <button type="button" className="ghost" onClick={onCompare}>Compare plans</button>
      </div>

      <details className="itinerary-secondary compact-tools">
        <summary>More tools</summary>
        <div className="secondary-tool-grid">
          <button type="button" className="ghost" onClick={() => onOpenSheet('invite')}>Edit invite</button>
          <button type="button" className="ghost" onClick={() => onOpenSheet('reminders')}>Reminders</button>
          <button type="button" className="ghost" onClick={() => onOpenSheet('late')}>Running late</button>
        </div>
      </details>
    </section>
  )
}

function PlanSummaryCard({
  ranked,
  intake,
  selectedVenue,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
}) {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  return (
    <section className="plan-summary" aria-label="Plan summary">
      <div className="summary-topline">
        <span>Selected plan</span>
        <span>{bookingLabels[ranked.plan.bookingType]}</span>
      </div>
      <h2>{ranked.plan.title}</h2>
      <p>{ranked.plan.shortPitch}</p>
      <div className="summary-grid">
        <span><strong>Date</strong>{formatPlanDate(intake.dateStart)} · {offsetTime(intake.dateStart, 0)}</span>
        <span><strong>Anchor</strong>{canonical.anchorPlace?.name ?? primaryAnchor(ranked.plan, canonical.meetArea)}</span>
        {selectedVenue && canonical.anchorPlace?.id !== selectedVenue.venue.id && (
          <span><strong>Selected venue</strong>{selectedVenue.venue.name}</span>
        )}
        <span><strong>Area</strong>{canonical.meetArea}</span>
        <span><strong>Duration</strong>{formatDuration(ranked.plan.estimatedDurationMinutes)}</span>
        <span><strong>Cost</strong>{formatCostRange(ranked.plan.estimatedCostTotal)}</span>
      </div>
      <div className="summary-note">
        <strong>Verify before relying on this plan</strong>
        <span>Check current venue details, route, and availability using the external links.</span>
      </div>
    </section>
  )
}

type ConciergeChatMessage = {
  id: number
  role: 'assistant' | 'user'
  text: string
}

type ConciergeProposal = {
  request: ConciergeRequest
  targetPlanId: string
}

function AdjustPanel({
  ranked,
  rankedPlans,
  intake,
  venuesByPlan,
  message,
  onAdjust,
  onSelect,
  onGoItinerary,
  onReviewVenue,
  selectedVenue,
  onOpenLate,
  onOpenExit,
}: {
  ranked: RankedPlan
  rankedPlans: RankedPlan[]
  intake: Intake
  venuesByPlan: Record<string, CuratedVenueMatch | undefined>
  message: string
  onAdjust: (message: string) => void
  onSelect: (planId: string) => void
  onGoItinerary: () => void
  onReviewVenue: () => void
  selectedVenue?: CuratedVenueMatch
  onOpenLate: () => void
  onOpenExit: () => void
}) {
  const nextMessageId = useRef(2)
  const [input, setInput] = useState('')
  const [proposal, setProposal] = useState<ConciergeProposal | null>(null)
  const [messages, setMessages] = useState<ConciergeChatMessage[]>([
    {
      id: 1,
      role: 'assistant',
      text: 'Tell me what should change. I can work with budget, noise, indoor plans, timing, romance, or food.',
    },
  ])
  const candidates = useMemo(
    () => conciergePlanCandidatesFor(intake, rankedPlans),
    [intake, rankedPlans],
  )
  const targetRanked = proposal
    ? rankedPlans.find((candidate) => candidate.plan.id === proposal.targetPlanId)
    : undefined
  const currentCanonical = canonicalPlanFor(ranked, intake, selectedVenue)
  const targetVenue = targetRanked ? venuesByPlan[targetRanked.plan.id] : undefined
  const targetCanonical = targetRanked
    ? canonicalPlanFor(targetRanked, intake, targetVenue)
    : undefined

  function appendMessage(role: ConciergeChatMessage['role'], text: string) {
    const id = nextMessageId.current
    nextMessageId.current += 1
    setMessages((current) => [...current, { id, role, text }])
  }

  function handleRequest(value: string) {
    const interpretation = interpretConciergeMessage(value)
    setProposal(null)

    if (interpretation.status === 'empty') {
      appendMessage('assistant', interpretation.reply)
      return
    }
    if (interpretation.status === 'privacy') {
      appendMessage('user', 'Private details withheld.')
      appendMessage('assistant', interpretation.reply)
      return
    }

    appendMessage('user', value.trim())
    if (interpretation.status !== 'proposal') {
      appendMessage('assistant', interpretation.reply)
      return
    }

    const candidate = selectConciergeCandidate(interpretation.request, candidates)
    if (!candidate) {
      appendMessage(
        'assistant',
        'I could not find an approved plan that makes that change without breaking your area, budget, or safety settings.',
      )
      return
    }
    if (candidate.planId === ranked.plan.id) {
      appendMessage('assistant', 'Your current plan already fits that request, so I left it unchanged.')
      return
    }

    setProposal({ request: interpretation.request, targetPlanId: candidate.planId })
    appendMessage('assistant', 'I found an approved option. Review it below. Nothing changes until you approve.')
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    handleRequest(input)
    setInput('')
  }

  function applyProposal() {
    if (!proposal || !targetRanked) return
    onSelect(targetRanked.plan.id)
    onAdjust(`Concierge applied: ${proposal.request.label}. ${targetRanked.plan.title} is now the active plan.`)
    appendMessage('assistant', `Applied: ${proposal.request.label}. Your itinerary now uses ${targetRanked.plan.title}.`)
    setProposal(null)
  }

  function cancelProposal() {
    setProposal(null)
    appendMessage('assistant', 'No change made. Your current itinerary is still active.')
  }

  return (
    <section className="surface" data-active-plan-id={ranked.plan.id}>
      <div className="section-heading">
        <span className="eyebrow">LumaDate Concierge</span>
        <h2>Adjust the plan by asking for one clear change.</h2>
        <p>Local mock. No hosted AI or messages.</p>
      </div>

      <section className="concierge" aria-label="LumaDate Concierge">
        <div className="concierge-log" role="log" aria-live="polite" aria-relevant="additions">
          {messages.map((chatMessage) => (
            <p className={`concierge-message ${chatMessage.role}`} key={chatMessage.id}>
              <span>{chatMessage.role === 'assistant' ? 'LumaDate' : 'You'}</span>
              {chatMessage.text}
            </p>
          ))}
        </div>

        <div className="concierge-suggestions" aria-label="Suggested adjustments">
          {conciergeSuggestions.map((suggestion) => (
            <button
              type="button"
              className="concierge-suggestion"
              key={suggestion}
              onClick={() => handleRequest(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <form className="concierge-form" onSubmit={submitMessage}>
          <label htmlFor="concierge-request">What should change?</label>
          <div>
            <input
              id="concierge-request"
              className="concierge-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={240}
              placeholder="Try: make it quieter"
              autoComplete="off"
            />
            <button type="submit" className="primary">Send</button>
          </div>
          <small>Do not enter addresses, phone numbers, email addresses, or links.</small>
        </form>

        {proposal && targetRanked && targetCanonical && (
          <section className="concierge-proposal" aria-label="Proposed itinerary change">
            <div className="concierge-proposal-heading">
              <span className="eyebrow">Approval required</span>
              <h3>{proposal.request.label}</h3>
              <p>Compare the active plan with the proposed replacement.</p>
            </div>
            <div className="concierge-comparison">
              <div className="concierge-plan before">
                <span>Current</span>
                <strong>{ranked.plan.title}</strong>
                <small>{currentCanonical.anchorPlace?.name ?? primaryAnchor(ranked.plan, currentCanonical.meetArea)}</small>
                <small>{formatDuration(ranked.plan.estimatedDurationMinutes)} | {formatCostRange(ranked.plan.estimatedCostTotal)}</small>
              </div>
              <span className="concierge-arrow" aria-hidden="true">to</span>
              <div
                className="concierge-plan after"
                data-plan-id={targetRanked.plan.id}
                data-venue-id={targetVenue?.venue.id}
              >
                <span>Proposed</span>
                <strong>{targetRanked.plan.title}</strong>
                <small>{targetCanonical.anchorPlace?.name ?? primaryAnchor(targetRanked.plan, targetCanonical.meetArea)}</small>
                <small>{formatDuration(targetRanked.plan.estimatedDurationMinutes)} | {formatCostRange(targetRanked.plan.estimatedCostTotal)}</small>
              </div>
            </div>
            <div className="concierge-actions">
              <button type="button" className="primary" onClick={applyProposal}>Apply change</button>
              <button type="button" className="secondary" onClick={cancelProposal}>Keep current plan</button>
            </div>
          </section>
        )}
      </section>

      {message && <p className="mock-update" role="status">{message}</p>}
      {message && (
        <button type="button" className="primary wide" onClick={onGoItinerary}>
          Open adjusted itinerary
        </button>
      )}
      <section className="adjust-venue-entry" aria-label="Selected venue">
        <div>
          <span className="eyebrow">Venue</span>
          <h3>{selectedVenue?.venue.name ?? primaryAnchor(ranked.plan, ranked.meetArea)}</h3>
          <p>{selectedVenue?.reason ?? 'Automatically chosen to fit this plan.'}</p>
        </div>
        <button type="button" className="secondary" onClick={onReviewVenue}>Review or change venue</button>
      </section>
      <button type="button" className="secondary wide" onClick={onOpenLate}>
        Open running-late assistant
      </button>
      <button type="button" className="ghost wide" onClick={onOpenExit}>
        Help me leave
      </button>
    </section>
  )
}

function AlertsPanel({
  ranked,
  intake,
  selectedVenue,
  reminders,
  onOpenReminders,
  onOpenAssistant,
  onOpenExit,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
  reminders: ReminderSettings
  onOpenReminders: () => void
  onOpenAssistant: () => void
  onOpenExit: () => void
}) {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  const firstStop = canonical.stops[0]
  const alerts = [
    reminders.dayBefore && 'Tomorrow morning: confirm the reservation or tickets.',
    reminders.twoHours && `Two hours before: review ${ranked.plan.title}. First stop: ${firstStop?.place?.name ?? canonical.meetArea}.`,
    reminders.leaveTime && `${ranked.leaveBy}: ${ranked.trafficNote}.`,
    reminders.runningLate && '15 minutes before: LumaDate will ask if you are on time.',
    reminders.safetyCheck && 'Safety check-in: copy your public itinerary to a trusted contact.',
  ].filter((alert): alert is string => Boolean(alert))

  return (
    <section className="surface">
      <div className="section-heading">
        <span className="eyebrow">Demo reminders</span>
        <h2>Copyable reminder checklist.</h2>
      </div>
      <TonightModeCard ranked={ranked} canonical={canonical} onOpenReminders={onOpenReminders} />
      <div className="alert-list">
        {alerts.map((alert) => (
          <p key={alert}>{alert}</p>
        ))}
      </div>
      <button type="button" className="primary wide" onClick={onOpenReminders}>
        Edit demo reminders
      </button>
      <button type="button" className="secondary wide" onClick={onOpenAssistant}>
        Open Luma Assistant demo
      </button>
      <button type="button" className="ghost wide" onClick={onOpenExit}>
        Help me leave
      </button>
    </section>
  )
}

function TonightModeCard({
  ranked,
  canonical,
  onOpenReminders,
}: {
  ranked: RankedPlan
  canonical: CanonicalPlan
  onOpenReminders: () => void
}) {
  return (
    <section className="tonight-card">
      <div>
        <span className="state-chip">Tonight mode</span>
        <h3>Ready when the plan starts moving.</h3>
        <p>{ranked.leaveBy}. {ranked.trafficNote}. {dressWeatherNote(ranked)}</p>
      </div>
      <div className="tonight-grid">
        <span>ETA: example 24 min</span>
        <span>Anchor: {canonical.anchorPlace?.name ?? canonical.meetArea}</span>
        <span>Backup: {ranked.plan.backupOptions[0] ?? 'nearby cafe'}</span>
        <span>Weather note: light layer</span>
      </div>
      <button type="button" className="secondary wide" onClick={onOpenReminders}>
        Review copyable reminders
      </button>
    </section>
  )
}

function SafetyPanel({
  ranked,
  intake,
  selectedVenue,
  copied,
  onCopy,
  onOpenExit,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
  copied: string
  onCopy: (label: string, text: string, selector?: string) => void
  onOpenExit: () => void
}) {
  const text = safetyText(ranked, intake, selectedVenue)
  const stops = publicStopDetails(ranked, intake, selectedVenue)
  return (
    <section className="surface">
      <div className="section-heading">
        <span className="eyebrow">Safety share</span>
        <h2>Share the public version of the plan.</h2>
        <p>{formatPlanDate(intake.dateStart)}. Only public places and planned arrival times are included. Private home/work anchors stay out.</p>
      </div>
      <div className="public-stop-list" aria-label="Public safety stops">
        {stops.map((stop) => (
          <article className="public-stop-card" key={stop.id}>
            <time>{stop.time}</time>
            <div>
              <strong>{stop.placeName}</strong>
              <span>{stop.title} · {stop.location}</span>
              <small>{stop.qualities}</small>
              {stop.mapsLink && (
                <a className="inline-link" href={stop.mapsLink} target="_blank" rel="noreferrer">
                  Open map
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
      <textarea className="copy-box safety-copy" data-copy-target="safety" value={text} readOnly />
      <div className="note-list">
        {ranked.plan.safetyNotes.map((note) => (
          <span key={note}>{note}</span>
        ))}
      </div>
      <button type="button" className="primary wide" onClick={() => onCopy('Safety copied', text, '[data-copy-target="safety"]')}>
        {copied === 'Safety copied' ? 'Copied' : 'Copy safety share'}
      </button>
      <button type="button" className="secondary wide" onClick={onOpenExit}>
        Help me leave
      </button>
    </section>
  )
}

function SavedSheet({
  saved,
  onOpen,
  onRemove,
  onClear,
  onClose,
}: {
  saved: SavedItinerary[]
  onOpen: (item: SavedItinerary) => void
  onRemove: (id: string) => void
  onClear: () => void
  onClose: () => void
}) {
  return (
    <SheetFrame title="Saved plans" onClose={onClose}>
      <div className="section-heading">
        <span className="eyebrow">Saved plans</span>
        <h2>Your shortlist and settings.</h2>
      </div>
      {saved.length === 0 ? (
        <p className="empty">No saved plans yet. Use Save for later on any ranked plan.</p>
      ) : (
        <div className="saved-list">
          {saved.map((item) => (
            <div className="saved-card" key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <p>{item.meetArea}</p>
                {item.venueName && <small>Venue: {item.venueName}</small>}
              </div>
              <div className="saved-actions">
                <button type="button" className="secondary" onClick={() => onOpen(item)}>
                  Open
                </button>
                <button type="button" className="ghost" onClick={() => onRemove(item.id)}>
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="ghost wide" onClick={onClear}>
        Clear planning data
      </button>
    </SheetFrame>
  )
}

function PrivacyCard({
  intake,
  ranked,
  selectedVenue,
}: {
  intake: Intake
  ranked: RankedPlan
  selectedVenue?: CuratedVenueMatch
}) {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  return (
    <section className="side-card">
      <span className="eyebrow">Privacy-aware meet point</span>
      <h3>{meetingLabels[intake.meetingMode]}</h3>
      <p>{canonical.meetArea}</p>
      <small>Exact home or work addresses are not included in invites or safety shares.</small>
    </section>
  )
}

function ForecastCard({ ranked, intake }: { ranked: RankedPlan; intake: Intake }) {
  const weather = mockWeatherAtArrival(intake.dateStart, ranked.plan.safetyProfile.outdoor)

  return (
    <section className="side-card">
      <span className="eyebrow">Traffic and crowd</span>
      <h3>Example leave time - verify in Maps</h3>
      <p>{ranked.leaveBy}. Demo traffic estimate: {ranked.trafficNote}</p>
      <p>Demo weather placeholder: {weather.summary}</p>
      <p>Demo crowd estimate - not live: {ranked.crowdForecast}</p>
      <small>Live Google Popular Times not connected. Verify before leaving.</small>
    </section>
  )
}

function SettingsCard({
  intake,
  onChange,
  onClear,
}: {
  intake: Intake
  onChange: <K extends keyof Intake>(key: K, value: Intake[K]) => void
  onClear: () => void
}) {
  return (
    <section className="side-card">
      <span className="eyebrow">Defaults</span>
      <label className="setting-group">
        <strong>Optional recommendations</strong>
        <span>First-date safe</span>
        <input
          type="checkbox"
          checked={intake.firstDateSafeMode}
          onChange={(event) => onChange('firstDateSafeMode', event.target.checked)}
        />
      </label>
      <p className="privacy-note"><strong>Always-on privacy</strong> Private origin is hidden and cannot be included in shared plan text.</p>
      <button type="button" className="ghost wide" onClick={onClear}>
        Clear planning data
      </button>
    </section>
  )
}

function BookingSheet({
  ranked,
  intake,
  selectedVenue,
  onClose,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
  onClose: () => void
}) {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  return (
    <SheetFrame title="Booking and reservation" onClose={onClose}>
      <p className="sheet-copy">
        External/demo only. LumaDate does not complete bookings, payments, calls, or reservations.
        Use these handoffs to verify current availability yourself.
      </p>
      <div className="provider-note">
        <strong>Main anchor</strong>
        <span>{canonical.anchorPlace?.name ?? primaryAnchor(ranked.plan, canonical.meetArea)}</span>
      </div>
      <div className="provider-list">
        {ranked.plan.providers.map((provider) => {
          const href = provider.mode === 'call' && provider.phone ? `tel:${provider.phone}` : provider.url
          const content = (
            <>
              <strong>{provider.label}</strong>
              <span>{providerModeLabel(provider.mode)}</span>
            </>
          )
          return href ? (
            <a
              key={`${provider.type}-${provider.label}`}
              className="provider-card"
              href={href}
              target={provider.url ? '_blank' : undefined}
              rel={provider.url ? 'noreferrer' : undefined}
            >
              {content}
            </a>
          ) : (
            <div key={`${provider.type}-${provider.label}`} className="provider-card provider-card-disabled" aria-disabled="true">
              {content}
            </div>
          )
        })}
      </div>
      <p className="sheet-copy">Before leaving: check maps, hours, review recency, weather for park stops, and the provider's own confirmation screen.</p>
    </SheetFrame>
  )
}

function ReminderSheet({
  reminders,
  onChange,
  onClose,
}: {
  reminders: ReminderSettings
  onChange: (settings: ReminderSettings) => void
  onClose: () => void
}) {
  const rows: Array<[keyof ReminderSettings, string]> = [
    ['dayBefore', 'Copy prompt: day before confirmation'],
    ['twoHours', 'Copy prompt: two hours before'],
    ['leaveTime', 'Copy prompt: leave-time reminder'],
    ['runningLate', 'Copy prompt: running-late check'],
    ['safetyCheck', 'Copy prompt: safety check-in'],
  ]
  return (
    <SheetFrame title="Demo reminder setup" onClose={onClose}>
      <p className="sheet-copy">
        These are copyable demo reminders only. LumaDate is not scheduling notifications or sending messages yet.
      </p>
      <div className="toggle-stack">
        {rows.map(([key, label]) => (
          <label className="toggle" key={key}>
            <input
              type="checkbox"
              checked={reminders[key]}
              onChange={(event) => onChange({ ...reminders, [key]: event.target.checked })}
            />
            {label}
          </label>
        ))}
      </div>
    </SheetFrame>
  )
}

function LateSheet({
  ranked,
  intake,
  selectedVenue,
  minutes,
  onMinutes,
  copied,
  onCopy,
  onClose,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
  minutes: number
  onMinutes: (minutes: number) => void
  copied: string
  onCopy: (label: string, text: string, selector?: string) => void
  onClose: () => void
}) {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  const message = `Hi, I have a plan for ${ranked.plan.title} at ${canonical.anchorPlace?.name ?? canonical.meetArea}. We are running about ${minutes} minutes late. Could you please let us know whether the plan can still work? Thank you.`
  return (
    <SheetFrame title="Running-late assistant" onClose={onClose}>
      <p className="sheet-copy">Choose the delay and copy a message. SMS is intentionally not sent in this demo.</p>
      <div className="segmented">
        {[5, 10, 15, 20].map((value) => (
          <button
            type="button"
            key={value}
            className={minutes === value ? 'active' : ''}
            aria-pressed={minutes === value}
            onClick={() => onMinutes(value)}
          >
            {value} min
          </button>
        ))}
      </div>
      <textarea className="copy-box" data-copy-target="late" value={message} readOnly />
      <div className="button-grid">
        <button type="button" className="primary" onClick={() => onCopy('Late copied', message, '[data-copy-target="late"]')}>
          {copied === 'Late copied' ? 'Copied' : 'Copy message'}
        </button>
        {canonical.anchorPlace?.mapsLink ? (
          <a className="secondary link-button" href={canonical.anchorPlace.mapsLink} target="_blank" rel="noreferrer">
            Find phone number in Maps
          </a>
        ) : (
          <button type="button" className="secondary" disabled>Phone lookup unavailable</button>
        )}
      </div>
      <p className="sheet-copy">{ranked.crowdBackup}</p>
    </SheetFrame>
  )
}

function SafetySheet({
  ranked,
  intake,
  selectedVenue,
  copied,
  onCopy,
  onClose,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
  copied: string
  onCopy: (label: string, text: string, selector?: string) => void
  onClose: () => void
}) {
  const text = safetyText(ranked, intake, selectedVenue)
  return (
    <SheetFrame title="Safety share" onClose={onClose}>
      <textarea className="copy-box safety-copy" data-copy-target="safety-sheet" value={text} readOnly />
      <button type="button" className="primary wide" onClick={() => onCopy('Safety copied', text, '[data-copy-target="safety-sheet"]')}>
        {copied === 'Safety copied' ? 'Copied' : 'Copy safety text'}
      </button>
    </SheetFrame>
  )
}

function InviteSheet({
  ranked,
  intake,
  selectedVenue,
  inviteDraft,
  onInviteDraft,
  copied,
  onCopy,
  onClose,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
  inviteDraft: string
  onInviteDraft: (draft: string) => void
  copied: string
  onCopy: (label: string, text: string, selector?: string) => void
  onClose: () => void
}) {
  const inviteText = `${inviteTextFor(ranked, intake, inviteDraft, selectedVenue)}

Booking note: ${bookingLabels[ranked.plan.bookingType]}`

  return (
    <SheetFrame title="Invite starter" onClose={onClose}>
      <p className="sheet-copy">Pick a tone, edit the message, and copy it yourself. LumaDate never auto-messages.</p>
      <div className="starter-list">
        {inviteStarters.map((starter) => (
          <button
            type="button"
            key={starter}
            className={inviteDraft === starter ? 'starter-card selected' : 'starter-card'}
            aria-pressed={inviteDraft === starter}
            onClick={() => onInviteDraft(starter)}
          >
            {starter}
          </button>
        ))}
      </div>
      <textarea
        className="copy-box"
        data-copy-target="invite"
        value={inviteText}
        onChange={(event) => onInviteDraft(event.target.value.split('\n\nPlan:')[0])}
      />
      <button type="button" className="primary wide" onClick={() => onCopy('Invite copied', inviteText, '[data-copy-target="invite"]')}>
        {copied === 'Invite copied' ? 'Copied' : 'Copy invite text'}
      </button>
    </SheetFrame>
  )
}

function AssistantSheet({
  ranked,
  intake,
  selectedVenue,
  onClose,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
  onClose: () => void
}) {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  const suggestions = [
    `${ranked.leaveBy}. ${ranked.trafficNote}.`,
    `If ${ranked.plan.title} feels crowded, pivot to ${ranked.plan.backupOptions[0] ?? 'a quieter nearby backup'}.`,
    `Keep it ${intake.moodTypes[0] ?? 'flexible'} and public: ${canonical.meetArea}. Anchor: ${canonical.anchorPlace?.name ?? 'verify the first stop'}.`,
  ]

  return (
    <SheetFrame title="Luma Assistant demo" onClose={onClose}>
      <p className="sheet-copy">
        Future assistant structure only. This demo does not track GPS, send messages, place calls,
        contact venues, or make reservations.
      </p>
      <div className="assistant-panel">
        <span className="eyebrow">Example suggestions</span>
        {suggestions.map((suggestion) => (
          <p key={suggestion}>{suggestion}</p>
        ))}
      </div>
      <div className="button-grid">
        <button type="button" className="secondary">
          Demo: re-rank if plans change
        </button>
        <button type="button" className="secondary">
          Demo: draft venue message
        </button>
        <button type="button" className="ghost">
          Demo only, confirmation required
        </button>
      </div>
      <p className="sheet-copy">
        Production version would require explicit permission, server-side providers, consent-aware messaging,
        and official maps/places APIs.
      </p>
    </SheetFrame>
  )
}

function ExitPlanSheet({
  ranked,
  intake,
  selectedVenue,
  copied,
  onCopy,
  onClose,
}: {
  ranked: RankedPlan
  intake: Intake
  selectedVenue?: CuratedVenueMatch
  copied: string
  onCopy: (label: string, text: string, selector?: string) => void
  onClose: () => void
}) {
  const [contactIntent, setContactIntent] = useState<TrustedContactIntent>('call_five')
  const [shareStatus, setShareStatus] = useState('')
  const contactMessage = trustedContactMessage(contactIntent, ranked, selectedVenue, intake)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  async function shareContactMessage() {
    setShareStatus('')
    if (!canShare) {
      onCopy('Contact message copied', contactMessage)
      setShareStatus('Device sharing is unavailable here, so the message was copied instead.')
      return
    }

    try {
      await navigator.share({
        title: 'LumaDate trusted-contact request',
        text: contactMessage,
      })
      setShareStatus('Share sheet closed. Confirm delivery in your messaging app; LumaDate cannot verify it.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setShareStatus('Share canceled. Nothing was sent by LumaDate.')
        return
      }
      onCopy('Contact message copied', contactMessage)
      setShareStatus('Sharing was unavailable, so the message was copied instead.')
    }
  }

  return (
    <SheetFrame title="Help me leave" onClose={onClose}>
      <p className="sheet-copy">
        Choose the smallest step that helps. LumaDate does not send messages, call anyone,
        monitor the date, or act as an emergency response service.
      </p>
      <section className="exit-flow-section" aria-labelledby="leave-quietly-title">
        <div className="exit-flow-heading">
          <span className="exit-step-number">1</span>
          <div>
            <h3 id="leave-quietly-title">Leave quietly</h3>
            <p>Tap a short line to copy it. You do not owe anyone a longer explanation.</p>
          </div>
        </div>
        <div className="exit-message-list">
          {calmExitMessages.map((message, index) => (
            <button
              type="button"
              className="starter-card exit-message-card"
              key={message}
              onClick={() => onCopy('Exit message copied', message)}
            >
              <span>{index === 0 ? 'Simple and direct' : index === 1 ? 'Not feeling well' : index === 2 ? 'Something came up' : 'Ride is ready'}</span>
              <strong>{message}</strong>
            </button>
          ))}
        </div>
        <details className="pressure-exit">
          <summary>They are pressuring me</summary>
          <p>Use a firm boundary, move toward staff or another public place, and avoid continuing to explain.</p>
          <div className="note-list">
            {firmExitMessages.map((message) => (
              <button type="button" className="ghost" key={message} onClick={() => onCopy('Firm exit copied', message)}>
                {message}
              </button>
            ))}
          </div>
        </details>
      </section>

      <section className="exit-flow-section trusted-contact-section" aria-labelledby="trusted-contact-title">
        <div className="exit-flow-heading">
          <span className="exit-step-number">2</span>
          <div>
            <h3 id="trusted-contact-title">Ask a trusted contact to call</h3>
            <p>This alpha does not store a contact or phone number. You choose the recipient in your device's share sheet.</p>
          </div>
        </div>
        <div className="trusted-contact-options" role="radiogroup" aria-label="Trusted contact urgency">
          {trustedContactOptions.map((option) => (
            <button
              type="button"
              role="radio"
              aria-checked={contactIntent === option.id}
              className={contactIntent === option.id ? 'trusted-contact-option selected' : 'trusted-contact-option'}
              key={option.id}
              onClick={() => {
                setContactIntent(option.id)
                setShareStatus('')
              }}
            >
              <span>{option.tone}</span>
              <strong>{option.label}</strong>
              <small>{option.helper}</small>
            </button>
          ))}
        </div>
        <textarea
          className="copy-box trusted-message-preview"
          data-copy-target="trusted-contact"
          aria-label="Trusted contact message preview"
          value={contactMessage}
          readOnly
        />
        <div className="trusted-contact-actions">
          <button type="button" className="primary" onClick={shareContactMessage}>
            {canShare ? 'Open share sheet' : 'Copy for trusted contact'}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => onCopy('Contact message copied', contactMessage, '[data-copy-target="trusted-contact"]')}
          >
            {copied === 'Contact message copied' ? 'Copied' : 'Copy message'}
          </button>
        </div>
        <small className="delivery-note">Review before sharing. LumaDate cannot confirm that a message was sent, delivered, or read.</small>
        {shareStatus && <p className="share-status" role="status">{shareStatus}</p>}
      </section>

      <section className="emergency-note" aria-label="Emergency help">
        <strong>Immediate danger is different.</strong>
        <span>If you feel unsafe or are in immediate danger, move to a staffed public place and contact emergency services or a trusted person directly.</span>
      </section>
    </SheetFrame>
  )
}

function SheetFrame({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useModalBackgroundInert(backdropRef)

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !sheetRef.current) return
      const focusable = [...sheetRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      )]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    closeButtonRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocus?.focus()
    }
  }, [])

  return (
    <div ref={backdropRef} className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <section ref={sheetRef} className="sheet">
        <div className="sheet-header">
          <h2>{title}</h2>
          <button ref={closeButtonRef} type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

export function publicStopDetails(ranked: RankedPlan, intake: Intake, selectedVenue?: CuratedVenueMatch) {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  return canonical.stops.map((step) => {
    const place = step.place
    const outdoor = place ? /park|walk|garden|outdoor/i.test(place.category) : ranked.plan.safetyProfile.outdoor
    return {
      id: step.id,
      time: offsetTime(intake.dateStart, step.timeOffsetMinutes),
      title: step.title,
      placeName: place?.name ?? step.title,
      location: place ? `${place.neighborhood} · public place` : `${canonical.meetArea} · verify in app`,
      mapsLink: place?.mapsLink,
      reviewLink: place?.reviewLink,
      qualities: [
        ranked.plan.safetyProfile.publicPlace && 'public',
        ranked.plan.safetyProfile.indoor && !outdoor && 'indoors/staffed where available',
        outdoor && 'outdoor/public',
        ranked.plan.safetyProfile.goodForFirstDate && 'easy-exit friendly',
      ].filter(Boolean).join(' · '),
    }
  })
}

export function safetyText(ranked: RankedPlan, intake: Intake, selectedVenue?: CuratedVenueMatch): string {
  const canonical = canonicalPlanFor(ranked, intake, selectedVenue)
  const stops = publicStopDetails(ranked, intake, selectedVenue)
    .map((stop) => `${stop.time} - ${stop.placeName} - ${stop.location}
Map: ${stop.mapsLink ?? 'verify in app'}
Notes: ${stop.qualities || 'public stop; verify before leaving'}`)
    .join('\n\n')

  return `LumaDate safety share
Plan: ${ranked.plan.title}
Public meet area: ${canonical.meetArea}
Date: ${formatPlanDate(intake.dateStart)}
Start: ${offsetTime(intake.dateStart, 0)}
Check-in: ${offsetTime(intake.dateStart, Math.min(ranked.plan.estimatedDurationMinutes, 150))}

Public stops:
${stops}

Last updated: ${new Date().toLocaleString()}
Private home/work addresses are not included.
Verify hours, route, and availability before leaving.`
}

export default App
