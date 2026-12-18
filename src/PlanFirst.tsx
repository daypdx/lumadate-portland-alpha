import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Welcome from './Welcome'
import Discover from './discover/Discover'
import { Invitation } from './Invitation'
import {
  activeDate,
  areas,
  at,
  cost,
  date,
  duration,
  heading,
  keyFor,
  modify,
  moods,
  names,
  replaceStop,
  route,
  sample,
  time,
  total,
  venues,
  type Quick,
  type Plan,
  type Preferences,
} from './evening'
import { bookmarks, quickKey, changeBookmark } from './planStorage'
import { PlanIcon as Icon } from './PlanIcon'
import { Compare, Consent, Editor, Sheet, Stops } from './PlannerSheet'
import { StudioBrand } from './StudioBrand'
import { PocketGuide } from './PocketGuide'
import { Guide, imageFor } from './Guide'
import './plan-first.css'

type Panel =
  | 'edit'
  | 'ideas'
  | 'stop'
  | 'swap'
  | 'proposal'
  | 'route'
  | 'guide'
  | 'invite'
  | 'saveConsent'
  | 'library'
  | 'about'
  | 'error'
  | 'storage'
  | 'safety'
  | null
type Suggestion = {
  next: Plan
  title: string
  detail: string
  back: 'ideas' | 'swap' | null
  origin: { index: number; draft: Preferences }
}
const quickLabels = { indoors: 'Keep it indoors', less: 'Spend less', later: 'Start later' }
const external = { target: '_blank', rel: 'noopener noreferrer' }

type Page = 'welcome' | 'quick' | 'portland'
function currentPage(): Page {
  if (location.hash === '#portland') return 'portland'
  if (['#quick', '#guided', '#ideas', '#board', '#discover'].includes(location.hash)) return 'quick'
  return 'welcome'
}

export default function PlanFirst() {
  const [page, setPage] = useState(currentPage)
  // Don't mount a planner on first arrival. Keep visited workspaces alive across Back/Forward.
  const [visited, setVisited] = useState({ quick: page === 'quick', portland: page === 'portland' })
  const previous = useRef(page)
  function navigate() {
    const next = currentPage()
    if (next !== 'welcome') setVisited((seen) => ({ ...seen, [next]: true }))
    setPage(next)
  }
  useEffect(() => {
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  useLayoutEffect(() => {
    if (page === previous.current) return
    previous.current = page
    window.scrollTo(0, 0)
    const selector =
      page === 'welcome' ? '.welcome-action a' : page === 'portland' ? '.ds-lead h1' : '#title'
    if (!document.querySelector('dialog[open]'))
      document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
  }, [page])
  function change(next: 'quick' | 'portland') {
    history.replaceState(null, '', '#' + next)
    navigate()
  }
  return (
    <>
      {page === 'welcome' && <Welcome />}
      {visited.quick && (
        <div hidden={page !== 'quick'}>
          <QuickHome visible={page === 'quick'} discover={() => change('portland')} />
        </div>
      )}
      {visited.portland && (
        <div hidden={page !== 'portland'}>
          <Discover visible={page === 'portland'} back={() => change('quick')} />
        </div>
      )}
    </>
  )
}
function QuickHome({ discover, visible }: { discover: () => void; visible: boolean }) {
  const [plan, setPlan] = useState(() => sample())
  const [example, setExample] = useState(true)
  const [previous, setPrevious] = useState<{ plan: Plan; example: boolean } | null>(null)
  const [pending, setPending] = useState<Suggestion | null>(null)
  const [draft, setDraft] = useState<Preferences>(plan)
  const [panel, show] = useState<Panel>(() =>
    location.hash === '#guided' ? 'edit' : location.hash === '#ideas' ? 'ideas' : null,
  )
  const [index, focusStop] = useState(0)
  const [books, setBooks] = useState(bookmarks)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const allowed = useRef(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const saved = books.some((q) => keyFor(q) === keyFor(plan))
  const [first, last] = heading(plan).split(' & ')
  const close = () => show(null)
  const edit = () => {
    setDraft(plan)
    show('edit')
  }
  const stop = venues[plan.stops[index] ?? plan.stops[0]]
  const expired = !activeDate(plan)
  useEffect(() => {
    const reload = (event: StorageEvent) => {
      if (!event.key || event.key === quickKey) setBooks(bookmarks())
    }
    window.addEventListener('storage', reload)
    return () => window.removeEventListener('storage', reload)
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 2800)
    return () => window.clearTimeout(timer)
  }, [notice])
  function finish(next: Plan, isExample: boolean, message: string) {
    setPlan(next)
    setExample(isExample)
    setPending(null)
    setNotice(message)
    close()
    requestAnimationFrame(() => {
      titleRef.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
  }
  function accept(next: Plan, message = 'Plan updated') {
    setPrevious({ plan, example })
    finish(next, false, message)
  }
  function propose(next: Plan, title: string, detail: string, back: Suggestion['back'] = null) {
    setPending({ next, title, detail, back, origin: { index, draft } })
    show('proposal')
  }
  function quick(kind: Quick) {
    const next = modify(plan, kind)
    if (!next) {
      setError(
        kind === 'later'
          ? 'That’s our latest start. Pick an earlier time.'
          : kind === 'less'
            ? 'No cheaper match for this neighborhood and mood.'
            : plan.stops.some((id) => venues[id].kind === 'leaf')
              ? 'No indoor swap within your budget.'
              : 'Every stop is already indoors.',
      )
      show('error')
      return
    }
    const skipped = plan.stops.filter((id) => !next.stops.includes(id)).map((id) => venues[id].name)
    const detail =
      kind === 'later'
        ? 'Same stops, half an hour later. Check the new times before heading out.'
        : kind === 'less'
          ? `Save about $${total(plan) - total(next)} while keeping your neighborhood and start time.`
          : `Skip ${skipped.join(' and ')}. Meet at ${names(next)[0]}. All stops are indoors, but the walk between them may not be.`
    propose(next, kind === 'later' ? 'Start 30 minutes later' : quickLabels[kind], detail)
  }
  function updateBooks(target: Plan, action: 'save' | 'remove', stay = false) {
    const next = changeBookmark(target, action)
    if (!next) {
      show('storage')
      return
    }
    setBooks(next)
    if (!stay) {
      close()
      setNotice(action === 'save' ? 'Saved in this browser' : 'Removed from saved plans')
    }
  }
  function toggle() {
    if (saved) updateBooks(plan, 'remove')
    else if (allowed.current) updateBooks(plan, 'save')
    else show('saveConsent')
  }
  function jump(id: 'board' | 'discover') {
    setNotice('')
    const target = document.getElementById(id)
    target?.querySelector<HTMLElement>('h1,h2')?.focus({ preventScroll: true })
    const header = document.querySelector<HTMLElement>('.mast')
    const inset = header && getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0
    window.scrollTo({
      top: id === 'board' ? 0 : (target?.getBoundingClientRect().top ?? 0) + window.scrollY - inset,
    })
  }
  function overlay() {
    switch (panel) {
      case 'edit':
        return (
          <Editor
            initial={draft}
            close={close}
            submit={(p) => {
              setDraft(p)
              show('ideas')
            }}
          />
        )
      case 'ideas':
        return (
          <Compare
            draft={draft}
            plan={plan}
            close={close}
            back={() => show('edit')}
            select={(q) =>
              propose(
                q,
                heading(q),
                `Try ${areas[q.area]} on ${date(q, true)}. Review the route before you decide.`,
                'ideas',
              )
            }
          />
        )
      case 'stop':
        return (
          <Sheet
            label={`Stop ${index + 1} of ${plan.stops.length} · ${at(plan, index)}`}
            title={stop.name}
            close={close}
            actions={
              <button className="alt wide" onClick={() => show('swap')}>
                Swap this stop <Icon name="swap" />
              </button>
            }
          >
            <p className="address">
              <Icon name="pin" size={18} />
              {stop.address}
            </p>
            <p>{stop.tip}</p>
            <div className="diff">
              {stop.cost ? `~$${stop.cost} for two` : 'No purchase planned'} ·{' '}
              {index ? 'Arrive' : 'Meet'} at {at(plan, index)}
            </div>
            <p className="hint">
              Check current hours and access before going. Links open external sites.
            </p>
            <div className="links">
              <a href={stop.site} {...external}>
                Official site <Icon name="ext" size={16} />
              </a>
              <a href={stop.map} {...external}>
                Open Maps <Icon name="ext" size={16} />
              </a>
            </div>
          </Sheet>
        )
      case 'swap': {
        const choices = replaceStop(plan, index)
        return (
          <Sheet
            label="Swap one stop"
            title={`Instead of ${stop.name}`}
            close={close}
            actions={
              <>
                <button className="alt" onClick={() => show('stop')}>
                  Back
                </button>
                <button className="main" onClick={edit}>
                  Edit plan
                </button>
              </>
            }
          >
            <p>
              Keep the {at(plan, index)} time and stay within the ${plan.budget} limit for two.
            </p>
            {choices.length ? (
              <div className="picklist">
                {choices.map((q) => {
                  const v = venues[q.stops[index]]
                  return (
                    <button
                      className="choice"
                      key={v.id}
                      onClick={() =>
                        propose(
                          q,
                          `Try ${v.name}`,
                          `Replace ${stop.name} at ${at(plan, index)}. The other stops stay the same.`,
                          'swap',
                        )
                      }
                    >
                      <span>
                        <b>{v.name}</b>
                        <small>
                          {v.description} · {cost(q)} total
                        </small>
                      </span>
                      <Icon name="next" />
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="reason">
                No other stop fits this spot. Try a different budget or mood.
              </p>
            )}
          </Sheet>
        )
      }
      case 'error':
        return (
          <Sheet
            label="Plan check"
            title="No change made"
            close={close}
            actions={
              <button className="main" onClick={edit}>
                Edit plan
              </button>
            }
          >
            <p>{error} Your current plan hasn’t changed.</p>
          </Sheet>
        )
      case 'proposal': {
        if (!pending) return null
        const { next, title, detail, back } = pending
        return (
          <Sheet
            label="Proposed change"
            title={title}
            close={close}
            actions={
              <>
                <button
                  className="alt"
                  onClick={() => {
                    if (back === 'swap') focusStop(pending.origin.index)
                    if (back === 'ideas') setDraft(pending.origin.draft)
                    show(back)
                  }}
                >
                  {back ? 'Back' : 'Not now'}
                </button>
                <button className="main" onClick={() => accept(next)}>
                  Apply change
                </button>
              </>
            }
          >
            <img className="strip" src={imageFor(next.stops)} alt="" />
            <p>{detail}</p>
            <Stops plan={next} />
            <div className="diff">
              {total(next) === total(plan)
                ? cost(plan)
                : `~$${total(plan)} → ~$${total(next)} for two`}
            </div>
            <p className="hint">
              {date(next)} · {time(next.start)} – {time(next.start + next.length)} ·{' '}
              {duration(next.length)}. Verify hours, prices and travel times.
            </p>
          </Sheet>
        )
      }
      case 'guide':
        return <PocketGuide plan={plan} close={close} />
      case 'route':
        return (
          <Sheet
            label="Walking route"
            title={areas[plan.area]}
            close={close}
            actions={
              <a className="main" href={route(plan).href} {...external}>
                Open in Google Maps <Icon name="ext" />
              </a>
            }
          >
            <p>Meet at the first public stop. Check walking times before you go.</p>
            <Stops plan={plan} addresses />
            <p className="hint">
              This is a stop list, not live directions. Opening Google Maps shares the public stops
              with Google.
            </p>
          </Sheet>
        )
      case 'invite':
        return (
          <Invitation
            plan={plan}
            allowed={allowed}
            close={close}
            expired={() => {
              setError(
                'The start time has passed. Choose a future date before sharing the invitation.',
              )
              show('error')
            }}
          />
        )
      case 'saveConsent':
        return (
          <Consent
            back={close}
            proceed={() => {
              allowed.current = true
              updateBooks(plan, 'save')
            }}
          />
        )
      case 'library':
        return (
          <Sheet
            label="This browser"
            title="Saved plans"
            close={close}
            actions={
              <button className="alt wide" onClick={close}>
                Back to plan
              </button>
            }
          >
            {books.length ? (
              <p className="hint">Stored in this browser. Choose a plan to reopen it.</p>
            ) : (
              <p>No saved plans yet. Use the bookmark by your plan’s title to save one here.</p>
            )}
            {books.map((q) => (
              <div className="savedRow" key={keyFor(q)}>
                <button className="choice" onClick={() => accept(q, 'Opened saved plan')}>
                  <span>
                    <b>{heading(q)}</b>
                    <small>
                      {date(q)} · {time(q.start)} · {areas[q.area]}
                      {activeDate(q) ? '' : ' · Past'}
                      <br />
                      {names(q).join(' → ')}
                    </small>
                  </span>
                  <Icon name="next" />
                </button>
                <button
                  className="exit"
                  aria-label={`Remove ${heading(q)} on ${date(q)} at ${time(q.start)}`}
                  onClick={() => updateBooks(q, 'remove', true)}
                >
                  <Icon name="x" />
                </button>
              </div>
            ))}
            <p className="hint">
              Looking for a plan from the full planner? Its saved list is separate.
            </p>
            <div className="links">
              <a href="?mode=full">
                Open full planner <Icon name="arrow" />
              </a>
            </div>
          </Sheet>
        )
      case 'storage':
        return (
          <Sheet
            label="Storage unavailable"
            title="Couldn’t update saved plans"
            close={close}
            actions={
              <button className="main" onClick={close}>
                Back to plan
              </button>
            }
          >
            <p>
              This browser’s storage is blocked or full. You can still review the plan and preview
              an invitation.
            </p>
          </Sheet>
        )
      case 'safety':
        return (
          <Sheet label="Meet in public" title="Planning safely" close={close}>
            <p>
              Meet at the public entrance of {names(plan)[0]}. Share your plans with someone you
              trust, arrange your own way home, and check the route in advance.
            </p>
            <Stops plan={plan} addresses />
            <p>
              If you need to leave, go to a staffed public place and call someone you trust. If
              you’re in immediate danger in the U.S., call 911. LumaDate cannot call or alert
              anyone.
            </p>
          </Sheet>
        )
      case 'about':
        return (
          <Sheet
            label="Portland alpha"
            title="How it works"
            close={close}
            actions={
              <button className="main" onClick={edit}>
                Edit plan
              </button>
            }
          >
            <p className="tip">
              <b>Start with an example.</b>Set a Portland neighborhood, date, time, budget and mood.
              Tap any stop for its address or to swap it.
            </p>
            <p className="tip">
              <b>Preview first.</b>Suggestions use local rules, not live AI. A new suggestion
              replaces the pending one, not the plan. Apply it or come back later.
            </p>
            <p className="tip">
              <b>Verify before going.</b>Use public meeting points. Check prices, menus,
              availability, hours, daylight, weather and travel times. LumaDate does not book,
              reserve, pay, message, or call.
            </p>
            <p className="tip">
              <b>Save on this device.</b>Quick bookmarks and optional Discovery history stay on this
              browser. Remove bookmarks in Saved. Delete downloaded postcards separately from your
              device. The full planner has its own list and more preferences.
            </p>
            <div className="links">
              <a href="font-licenses.txt" {...external}>
                Font licenses <Icon name="ext" size={16} />
              </a>
            </div>
          </Sheet>
        )
      default:
        return null
    }
  }
  return (
    <>
      <header className="shell mast">
        <StudioBrand />
        <span className="city">
          <Icon name="pin" size={17} /> Portland, OR
        </span>
        <nav aria-label="Planner">
          <button onClick={() => jump('discover')}>Explore</button>
          <button onClick={() => jump('board')}>My plan</button>
          <a className="full" href="?mode=full">
            Full planner <Icon name="ext" size={15} />
          </a>
          <button id="saved" onClick={() => show('library')}>
            <Icon name="save" size={18} />
            Saved{books.length ? ` (${books.length})` : ''}
          </button>
        </nav>
      </header>{' '}
      <main className="shell">
        <section id="board" aria-labelledby="title">
          <div className="left-page">
            <div className="print-face" key={imageFor(plan.stops)}>
              <img
                width="1440"
                height="1080"
                alt=""
                src={imageFor(plan.stops)}
                fetchPriority="high"
              />
              <button
                className="pocket"
                aria-label="Open pocket guide"
                onClick={() => show('guide')}
              >
                <Icon name="book" size={17} />
                Pocket guide
              </button>
            </div>
            <div className="tools">
              {(Object.keys(quickLabels) as Quick[]).map((kind) => (
                <button key={kind} onClick={() => quick(kind)}>
                  <Icon
                    name={kind === 'later' ? 'clock' : kind === 'indoors' ? 'rain' : 'coin'}
                    size={18}
                  />
                  {quickLabels[kind]}
                </button>
              ))}
            </div>
          </div>
          <div className="right-page">
            <div className="intro">
              <div className="eyebrow">
                <span>{example ? 'Sample plan' : 'Your plan'}</span> <i />
                {areas[plan.area]}
              </div>
              <button
                className={saved ? 'save marked' : 'save'}
                onClick={toggle}
                aria-pressed={saved}
                aria-label={saved ? 'Remove saved plan' : 'Save plan'}
              >
                <Icon name="save" size={21} />
              </button>
              <h1 tabIndex={-1} ref={titleRef} id="title">
                {first} <em>&amp; {last}</em>
              </h1>
              <div className="meta">
                <button
                  onClick={edit}
                  aria-label={`Edit date and time: ${date(plan)} at ${time(plan.start)}`}
                >
                  <Icon name="cal" size={17} />
                  {date(plan)}
                </button>
                <span>
                  <Icon name="clock" size={17} />
                  {duration(plan.length)}
                </span>
                <span>{cost(plan)}</span>
              </div>
            </div>
            {expired && (
              <p className="notice">
                This start time has passed. Edit the date before inviting someone.
              </p>
            )}
            <ol id="stops">
              {plan.stops.map((id, k) => {
                const v = venues[id]
                return (
                  <li key={id}>
                    <time>{at(plan, k)}</time>
                    <span className={'station ' + v.kind}>
                      <Icon name={v.kind} size={20} />
                    </span>
                    <button
                      className="venue"
                      onClick={() => {
                        focusStop(k)
                        show('stop')
                      }}
                    >
                      <span>
                        <strong>{v.name}</strong>
                        <span className="sub">
                          {k === 0 ? 'Meet here · ' : ''}
                          {v.description}
                        </span>
                      </span>
                      <Icon name="next" size={17} />
                    </button>
                  </li>
                )
              })}
            </ol>
            <div className="tools-small">
              <button onClick={() => show('route')}>
                <Icon name="fold" size={17} />
                View route
              </button>
              <button
                onClick={() => {
                  setDraft(plan)
                  show('ideas')
                }}
              >
                <Icon name="swap" size={17} />
                Other ideas
              </button>
              {previous && (
                <button
                  onClick={() => {
                    finish(previous.plan, previous.example, 'Change undone')
                    setPrevious(null)
                  }}
                >
                  <Icon name="undo" size={16} />
                  Undo change
                </button>
              )}
            </div>
            {pending && (
              <button className="review" onClick={() => show('proposal')}>
                Review pending change <Icon name="arrow" size={17} />
              </button>
            )}
            <div className="actions">
              <button className="alt" onClick={edit}>
                <Icon name="edit" size={17} />
                Edit plan
              </button>
              <button
                className="main"
                onClick={() => {
                  if (!activeDate(plan)) {
                    edit()
                    return
                  }
                  show('invite')
                }}
              >
                {expired ? 'Choose a new date' : 'Preview invite'} <Icon name="share" size={18} />
              </button>
            </div>
            <p className="note">Check hours, travel time and prices. Nothing is booked.</p>
          </div>
        </section>
        <Guide
          current={plan}
          goBack={() => jump('board')}
          review={(q, note) =>
            propose(
              q,
              heading(q),
              `${note} ${q.day !== plan.day ? `Moves your plan from ${date(plan)} to ${date(q)}. ` : ''}` +
                `New settings: ${areas[q.area]} · Up to $${q.budget} for two · ${moods[q.mood]}.`,
            )
          }
        />
        <div className="ds-switch">
          <button onClick={discover}>
            <Icon name="pin" />
            Discover Portland
          </button>
          <span>Quick planner · separate plan</span>
        </div>
        <footer>
          <span>Portland controlled alpha</span>
          <nav aria-label="More">
            <button className="plain" onClick={() => show('about')}>
              How it works
            </button>
            <button className="plain" onClick={() => show('safety')}>
              Safety
            </button>

            <a href="privacy.html">Privacy</a>
            <a href="terms.html">Terms</a>
            <a href="support.html">Support</a>
            <a href="feedback.html">Feedback</a>
          </nav>
        </footer>
      </main>
      {visible && overlay()}
      <div role="status" id="status">
        {notice}
      </div>
    </>
  )
}
