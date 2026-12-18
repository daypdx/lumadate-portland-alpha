import { useEffect, useRef, useState } from 'react'
import { chargeCheck } from './cost'
import { StudioBrand } from '../StudioBrand'
import { Sheet } from '../PlannerSheet'
import { time, portland } from '../evening'
import { PlanIcon } from '../PlanIcon'
import { profiles, concepts, independents } from './concepts'
import { variants, type Variant } from './variants'
import { assign, preview, requests } from './design'
import { pick, outside, type Brief, type Trip } from './engine'
import { blank, readMemory, rate, remember, storageKey, update, type Memory } from './memory'
import {
  budgets,
  walks,
  starts,
  search,
  routing,
  stamp,
  clockOK,
  recheck,
  snapshotURL,
  type Report,
  type Discovery,
} from './snapshot'
import { Findings, Source } from './Checks'
import './discover.css'

const types: Record<string, string> = {
  any: 'Surprise me',
  books: 'Books',
  records: 'Records',
  art: 'Art',
  games: 'Games',
  park: 'Parks',
  coffee: 'Coffee',
  food: 'Food',
  dessert: 'Dessert',
  shop: 'Shops',
}
const fmt = (day: string) =>
  new Date(day + 'T12:00Z').toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
function shift(day: string, n: number) {
  return new Date(Date.parse(day + 'T12:00Z') + n * 86400000).toISOString().slice(0, 10)
}
const defaults = (): Brief => ({
  area: 'hawthorne',
  focus: 'any',
  partner: 'any',
  day: shift(portland().day, 1),
  start: 780,
  length: 150,
  budget: 70,
  walk: 15,
  cover: false,
  local: false,
})
type Board = {
  brief: Brief
  pool: Trip[]
  rows: Trip[]
  seen: Trip[]
  data: Discovery
  dry: boolean
}
const changeDate = (t: Trip) =>
  clockOK({ ...t.brief, start: t.stops[0].start, length: t.stops.at(-1)!.end - t.stops[0].start })
const face = (t: Trip) => t.stops[0].idea.title
const activityLabel = (x: { id: string; category: string; variant?: Variant }) =>
  x.variant ? variants[x.variant].title : (concepts.find((i) => i.id === x.id)?.title ?? x.category)
function costs(t: Trip) {
  if (t.cost !== undefined) return `Your estimate: $${t.cost.toFixed(2)} for two`
  return t.unknownCost
    ? `Price not verified · $${t.brief.budget} limit for two`
    : '$0 planned · no purchases'
}
function link(t: Trip) {
  const map = t.stops.map((s) => s.place.name + ', ' + (s.place.address || 'Portland, OR'))
  if (map.length === 1)
    return 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: map[0] })
  return (
    'https://www.google.com/maps/dir/?' +
    new URLSearchParams({ api: '1', origin: map[0], destination: map[1], travelmode: 'walking' })
  )
}
function Itinerary({ t }: { t: Trip }) {
  return (
    <>
      <p className="ds-date">
        {fmt(t.brief.day)} · {time(t.stops[0].start)} – {time(t.stops.at(-1)!.end)} PT
      </p>
      <p>{costs(t)}</p>
      {t.stops.map(({ idea, place: p, start, end, state }, index) => (
        <div className="ds-stop" key={p.id}>
          <small>
            {time(start)} → {time(end)}
          </small>
          <h3>{p.name}</h3>
          {p.address && <p>{p.address}</p>}
          {p.source === 'City' && <p>{p.detail}</p>}
          <p>{idea.prompt}</p>
          {p.owner && (
            <p>
              {p.owner.reason} <Source url={p.owner.url}>Ownership source</Source>
            </p>
          )}
          <p className="ds-meta">
            {state === 'fits'
              ? 'Listed hours fit · verify exceptions'
              : 'Unverified hours · confirm before going'}{' '}
            {p.hours && ` · ${p.hours}`}
          </p>
          <Source url={p.url}>{p.source === 'OSM' ? 'OpenStreetMap' : 'City of Portland'}</Source>{' '}
          <small> · data {stamp(p.asOf)} PT</small>
          {!index && t.leg && (
            <p className="ds-leg">
              {t.leg.walk} min walk · {t.leg.metres} m + {t.stops[1].start - end - t.leg.walk} min
              buffer
            </p>
          )}
        </div>
      ))}
      <p>
        <Source url={link(t)}>Open in Google Maps</Source>
      </p>
    </>
  )
}
function Votes({ t, m, save }: { t: Trip; m: Memory; save: (v: Memory) => void }) {
  return (
    <div className="ds-votes">
      {([1, -1] as const).map((n) => (
        <button
          key={n}
          aria-pressed={m.votes.some((v) => v.id === t.id && v.value === n)}
          onClick={() => save(rate(m, t, n))}
        >
          {n === 1 ? 'More like this' : 'Not for me'}
        </button>
      ))}
    </div>
  )
}
function chooseRows(pool: Trip[], m: Memory, seen: Trip[], wet: boolean) {
  return pick(pool, m, seen, 3, wet)
}
const today = () => portland().day
export default function Discover({ back, visible }: { back: () => void; visible: boolean }) {
  const [form, setForm] = useState(defaults),
    [mem, setMem] = useState(() => readMemory()),
    [board, setBoard] = useState<Board | null>(null)
  const [busy, load] = useState(''),
    [msg, note] = useState(''),
    [fault, warn] = useState('')
  const [active, setActive] = useState<Trip | null>(null),
    [pending, view] = useState<Trip | null>(null),
    [undo, prior] = useState<{ t: Trip | null; history: Memory['history'] } | null>(null)
  const [charge, price] = useState('')
  const [report, show] = useState<Report | null>(null),
    [ok, confirm] = useState(false),
    [checking, setChecking] = useState(false)
  const epoch = useRef(0),
    inspection = useRef(0),
    places = useRef<HTMLDivElement>(null),
    [seed] = useState(() => crypto.getRandomValues(new Uint16Array(1))[0])
  const [recent, track] = useState<string[]>([])
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === storageKey || e.key === null) {
        setMem(readMemory())
        prior(null)
        track([])
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  function save(next: Memory) {
    if ((next.on || mem.on) && !update(undefined, next)) {
      warn(
        'Browser storage unavailable. Changes were not saved. Clear site data to remove earlier history.',
      )
      return
    }
    // Undo may restore the tab’s active plan, but never import guest history on opt-in.
    if (next.on && !mem.on) prior((previous) => (previous ? { ...previous, history: [] } : null))
    setMem(next)
    warn('')
  }
  function erase() {
    const empty = blank(),
      removed = update(undefined, empty)
    setMem(empty)
    prior(null)
    track([])
    note('')
    warn(
      removed
        ? ''
        : 'Could not erase this browser’s stored data. Clear site data before sharing this device.',
    )
  }
  function set<K extends keyof Brief>(k: K, v: Brief[K]) {
    setForm((f) => ({ ...f, [k]: v }))
    note('')
  }
  function stop() {
    epoch.current++
    load('')
    note('Stopped. Your plan is unchanged.')
  }
  async function find(b: Brief) {
    if (!clockOK(b)) {
      note('Choose a future Portland start within 30 days.')
      return
    }
    const n = ++epoch.current
    load('Reading the Portland snapshot…')
    note('')
    try {
      const data = await search(b.area)
      if (epoch.current !== n) return
      const candidates = assign(data.places, concepts, independents, b, mem, seed),
        pairs = requests(candidates, b)
      const pool = preview(b, candidates, pairs, routing(data, pairs))
      const rows = chooseRows(
        pool.filter((t) => !recent.includes(t.key)),
        mem,
        [],
        false,
      )
      setBoard({ brief: b, pool, rows, seen: [], data, dry: false })
      track((r) => [...r, ...rows.map((t) => t.key)].slice(-24))
      requestAnimationFrame(() => places.current?.focus())
    } catch {
      if (epoch.current === n)
        note(
          'Couldn’t load the Portland snapshot. Try again or use the Quick planner. Your plan is unchanged.',
        )
    } finally {
      if (epoch.current === n) load('')
    }
  }
  function more(mode: 'more' | 'dry' | 'again') {
    if (!board) return
    const reset = mode === 'again',
      dry = mode === 'dry' || (!reset && board.dry)
    const seen = reset ? [] : [...board.seen, ...board.rows]
    const all = board.pool.filter(
      (t) =>
        (!dry || t.stops.every((s) => !outside(s.place))) && (reset || !recent.includes(t.key)),
    )
    const rows = chooseRows(all, reset ? { ...mem, history: [] } : mem, seen, false)
    setBoard({ ...board, seen, rows, dry })
    track((r) => [...(reset ? [] : r), ...rows.map((t) => t.key)].slice(-24))
  }
  function close() {
    inspection.current++
    view(null)
    show(null)
    confirm(false)
    setChecking(false)
  }
  async function check(t: Trip) {
    const sequence = ++inspection.current
    setChecking(true)
    show(null)
    confirm(false)
    try {
      const result = await recheck(t)
      if (inspection.current !== sequence) return
      show(result)
    } catch {
      if (inspection.current === sequence)
        show({
          blocked: true,
          uncertain: true,
          warnings: ['Could not recheck. Please try again.'],
          lines: [],
          checked: '',
        })
    } finally {
      if (inspection.current === sequence) setChecking(false)
    }
  }
  function open(t: Trip) {
    close()
    price('')
    view(t)
  }
  const entered = chargeCheck(charge, pending?.brief.budget ?? 0),
    over = entered === 'over' || entered === 'invalid'
  const uncertain =
    !!pending &&
    (!!report?.uncertain || pending.unknownCost || pending.stops.some((s) => s.state === 'unknown'))
  function apply() {
    if (!pending || !report || report.blocked || checking || (uncertain && !ok) || over) return
    if (!changeDate(pending) || Date.now() - Date.parse(report.checked) > 300000) {
      show({
        ...report,
        blocked: true,
        warnings: ['This check expired. Review the time and recheck.'],
      })
      return
    }
    prior({ t: active, history: mem.history })
    setActive(entered === 'fits' ? { ...pending, cost: Number(charge) } : pending)
    save(remember(mem, pending, pending.brief.day))
    close()
    window.scrollTo(0, 0)
  }
  const profile = profiles[form.area]
  function select(k: 'focus' | 'partner', label: string) {
    return (
      <label>
        {label}
        <select value={form[k]} onChange={(e) => set(k, e.target.value)}>
          {Object.entries(types).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <div className="ds shell">
      <header>
        <StudioBrand />
        <button onClick={back}>
          <PlanIcon name="book" />
          Quick planner
        </button>
      </header>
      {active && (
        <section className="ds-active">
          <div className="eyebrow">Your discovery plan · this tab</div>
          <h2>{face(active)}</h2>
          <p>
            {fmt(active.brief.day)} · {time(active.stops[0].start)} ·{' '}
            {active.stops.map((s) => s.place.name).join(' → ')}
          </p>
          <div className="ds-controls">
            <button className="main" onClick={() => open(active)}>
              View plan
            </button>
            <button
              className="alt"
              onClick={() => {
                open(active)
                void check(active)
              }}
            >
              Check this plan
            </button>
            {undo && (
              <button
                onClick={() => {
                  setActive(undo.t)
                  save({ ...mem, history: undo.history })
                  prior(null)
                }}
              >
                Undo change
              </button>
            )}
          </div>
        </section>
      )}
      <main>
        <section className="ds-lead">
          <div>
            <div className="eyebrow">Oregon · Portland alpha</div>
            <h1 tabIndex={-1}>
              Discover <em>Portland</em>
            </h1>
            <p>
              Pick a neighborhood and tell us what you both enjoy. We’ll suggest a few ways to spend
              the time together.
            </p>
          </div>
          <img src={import.meta.env.BASE_URL + 'prints/pearl.webp'} alt="" />
        </section>
        <div className="ds-layout">
          <aside>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void find(form)
              }}
            >
              <fieldset disabled={!!busy}>
                <legend className="eyebrow">01 / Neighborhood</legend>
                <label className="ds-area">
                  Search area
                  <select
                    value={form.area}
                    onChange={(e) => {
                      const area = e.target.value
                      setForm({
                        ...form,
                        area,
                        local: area === 'parks' ? false : form.local,
                        cover: area === 'parks' ? false : form.cover,
                      })
                    }}
                  >
                    {Object.entries(profiles).map(([v, p]) => (
                      <option key={v} value={v}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <p>{profile.hint}</p>
                <div className="ds-fields">
                  <label>
                    Date in Portland
                    <input
                      type="date"
                      value={form.day}
                      min={today()}
                      max={shift(today(), 30)}
                      required
                      onChange={(e) => set('day', e.target.value)}
                    />
                  </label>
                  <label>
                    Start
                    <select value={form.start} onChange={(e) => set('start', +e.target.value)}>
                      {starts.map((v) => (
                        <option value={v} key={v}>
                          {time(v)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Time available
                    <select value={form.length} onChange={(e) => set('length', +e.target.value)}>
                      {[60, 90, 120, 150, 180, 210, 240].map((v) => (
                        <option key={v} value={v}>
                          {v} min
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Limit for two
                    <select value={form.budget} onChange={(e) => set('budget', +e.target.value)}>
                      {budgets.map((v) => (
                        <option key={v} value={v}>
                          ${v}
                        </option>
                      ))}
                    </select>
                  </label>
                  {select('focus', 'Your interest')}
                  {select('partner', 'Their interest')}
                </div>
                {form.area !== 'parks' && (
                  <>
                    <label>
                      Walking per leg
                      <select value={form.walk} onChange={(e) => set('walk', +e.target.value)}>
                        {walks.map((v) => (
                          <option key={v} value={v}>
                            {v ? `Up to ${v} min` : 'One place'}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="ds-toggle">
                      <input
                        type="checkbox"
                        checked={form.local}
                        onChange={(e) => set('local', e.target.checked)}
                      />
                      Independents with sources only
                    </label>
                    <label className="ds-toggle">
                      <input
                        type="checkbox"
                        checked={form.cover}
                        onChange={(e) => set('cover', e.target.checked)}
                      />
                      Indoor stops · walks may be outside
                    </label>
                  </>
                )}
                <button type="submit" className="main wide">
                  Find dates <PlanIcon name="arrow" />
                </button>
                <p>
                  Using a Dec 17, 2026 Portland snapshot. Hours, prices and walking times aren’t
                  live. Confirm details with each place.
                </p>
                <p>
                  For a postcard invitation, make a separate plan in Quick planner at the top of
                  this page.
                </p>
              </fieldset>
            </form>
            {busy && (
              <div role="status" className="ds-controls">
                {busy} <button onClick={stop}>Cancel</button>
              </div>
            )}
            {msg && (
              <p role="status" className="ds-warn">
                {msg}
              </p>
            )}
          </aside>
          <div ref={places} tabIndex={-1} className="ds-results">
            {busy ? (
              <section className="ds-start" aria-busy="true">
                <span className="eyebrow">02 / Search in progress</span>
                <h2>{busy}</h2>
                <p>Your current plan won’t change. Cancel to go back.</p>
              </section>
            ) : !board ? (
              <section className="ds-start">
                <span className="eyebrow">02 / A date with a story</span>
                <h2>{profile.name}</h2>
                <p>Pick two interests. We’ll look for a way to do both without crossing town.</p>
                {concepts
                  .filter((x) =>
                    (form.area === 'parks'
                      ? ['park']
                      : form.area === 'alberta'
                        ? ['art', 'shop', 'dessert']
                        : form.area === 'pearl'
                          ? ['books', 'art', 'park']
                          : ['records', 'books', 'coffee']
                    ).includes(x.category),
                  )
                  .filter((x, k, a) => a.findIndex((y) => y.category === x.category) === k)
                  .slice(0, 3)
                  .map((i) => (
                    <article key={i.id}>
                      <strong>{i.title}</strong>
                      <p>{i.prompt}</p>
                    </article>
                  ))}
                <small>Sample activities only. Search to find actual places and schedules.</small>
              </section>
            ) : (
              <>
                <span className="eyebrow">
                  02 / {profiles[board.brief.area].name} · {fmt(board.brief.day)}
                </span>
                <h2>{board.dry ? 'Out of the rain' : 'Ideas for two'}</h2>
                <p>
                  {time(board.brief.start)} – {time(board.brief.start + board.brief.length)} · $
                  {board.brief.budget} for two
                  {` · ${board.data.places.length} places in the snapshot`}
                </p>
                {(board.dry || board.brief.cover) && (
                  <p className="ds-meta">
                    We filtered out likely outdoor stops. Confirm indoor access before going. Walks
                    may be outside.
                  </p>
                )}
                <p className="ds-meta">
                  Snapshot: {stamp(board.data.places[0].asOf)} PT · not live. Check special hours
                  and availability.
                </p>
                {!board.dry && !board.brief.cover && board.brief.area !== 'parks' && (
                  <button className="alt" onClick={() => more('dry')}>
                    Try indoor alternatives
                  </button>
                )}
                {board.rows.map((t) => (
                  <article className="ds-card" data-discovery={t.key} key={t.key}>
                    <div className="eyebrow">
                      {time(t.stops[0].start)} – {time(t.stops.at(-1)!.end)}
                      {t.leg ? ` · ${t.leg.walk} min walk` : ' · One place'}
                    </div>
                    <h3>{face(t)}</h3>
                    <strong>{t.stops.map((s) => s.place.name).join(' → ')}</strong>
                    <p>
                      {''}
                      {t.stops[0].idea.prompt}
                    </p>
                    <p className="ds-meta">
                      {costs(t)} ·{' '}
                      {t.stops.some((s) => s.state === 'unknown')
                        ? 'Check hours'
                        : 'Listed hours fit'}
                    </p>
                    <div className="ds-controls">
                      <button className="main" onClick={() => open(t)}>
                        Preview date
                      </button>
                      <Votes t={t} m={mem} save={save} />
                    </div>
                  </article>
                ))}
                {!board.rows.length && (
                  <p className="ds-warn">
                    {board.pool.length
                      ? 'No unseen matches. Try a new setting or revisit earlier ideas.'
                      : 'No complete match for that window. Try another time or area.'}
                  </p>
                )}
                {board.pool.length > 0 && (
                  <div className="ds-controls">
                    {board.rows.length > 0 ? (
                      <button className="alt" onClick={() => more('more')}>
                        Something different
                      </button>
                    ) : (
                      <button className="alt" onClick={() => more('again')}>
                        Revisit earlier ideas
                      </button>
                    )}
                  </div>
                )}
                {board.data && (
                  <details>
                    <summary>Browse returned places · not screened</summary>
                    {board.data.places.map((p) => (
                      <article key={p.id}>
                        <Source url={p.url}>{p.name}</Source>
                        <p>
                          {p.category} · {p.detail} · {p.hours || 'No hours provided'} ·{' '}
                          {stamp(p.asOf)} PT
                        </p>
                      </article>
                    ))}
                  </details>
                )}
              </>
            )}
            <section className="ds-memory">
              <h3>Your taste, your choice</h3>
              <label className="ds-toggle">
                <input
                  type="checkbox"
                  checked={mem.on}
                  onChange={(e) => (e.target.checked ? save({ ...blank(), on: true }) : erase())}
                />
                Remember on this browser
              </label>
              <p>
                Off by default. Feedback steers future searches. Turning this on starts a new local
                history of up to 20 accepted dates and 48 ratings. Anyone using this browser can see
                them. Turning it off erases them.
              </p>
              {mem.on && (
                <details>
                  <summary>
                    {mem.history.length} {mem.history.length === 1 ? 'date' : 'dates'} ·{' '}
                    {mem.votes.length} {mem.votes.length === 1 ? 'rating' : 'ratings'}
                  </summary>
                  {mem.history.map((x) => (
                    <p key={x.key}>
                      {x.day} · {activityLabel(x)}
                    </p>
                  ))}
                  {mem.votes.map((x) => (
                    <p key={x.id}>
                      {x.value === 1 ? 'More' : 'Less'} · {activityLabel(x)}
                    </p>
                  ))}
                </details>
              )}
              <button className="ds-erase" onClick={erase}>
                Erase history &amp; feedback
              </button>
              {fault && <p role="alert">{fault}</p>}
            </section>
          </div>
        </div>
      </main>
      <footer>
        Portland alpha · No accounts or bookings. <a href="privacy.html">Privacy</a> ·{' '}
        <a href="support.html">Help</a> ·{' '}
        <Source url="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors · ODbL
        </Source>{' '}
        · City of Portland.{' '}
        <a href={snapshotURL} download="portland-snapshot.json">
          Download the data
        </a>
        . Walking estimates aren’t live directions or an accessibility check.
      </footer>
      {visible && pending && (
        <Sheet
          title={face(pending)}
          label={active === pending ? 'Your date' : 'Review a discovery'}
          close={close}
          actions={
            <>
              <button className="alt" onClick={close}>
                Back
              </button>
              {active !== pending && report && !report.blocked ? (
                <button
                  className="main"
                  onClick={apply}
                  disabled={checking || (uncertain && !ok) || over}
                >
                  Apply change
                </button>
              ) : (
                <button className="main" disabled={checking} onClick={() => check(pending)}>
                  {checking ? 'Checking…' : 'Check this plan'}
                </button>
              )}
            </>
          }
        >
          <Itinerary t={pending} />
          {report && <Findings data={report} reveal />}
          {checking && <p role="status">Checking the schedule. Your plan stays put.</p>}
          {pending.unknownCost && active !== pending && (
            <>
              <label>
                Estimated total for two · optional
                <input
                  type="text"
                  inputMode="decimal"
                  maxLength={8}
                  placeholder="USD, including extras"
                  value={charge}
                  onChange={(e) => {
                    price(e.target.value)
                    confirm(false)
                  }}
                />
              </label>
              {over && (
                <p role="alert">
                  {entered === 'over'
                    ? 'Over your limit. This plan cannot be applied.'
                    : 'Enter a dollar amount with up to two decimals.'}
                </p>
              )}
            </>
          )}
          {active !== pending && report && !report.blocked && uncertain && (
            <label className="ds-toggle">
              <input type="checkbox" checked={ok} onChange={(e) => confirm(e.target.checked)} />
              Keep as tentative. I’ll confirm costs, entry and timing.
            </label>
          )}
          {!report && !checking && (
            <p>Review the schedule before applying. Your Quick planner stays separate.</p>
          )}
        </Sheet>
      )}
    </div>
  )
}
