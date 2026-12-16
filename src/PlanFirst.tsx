import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  activeDate,
  areas,
  at,
  cost,
  date,
  duration,
  heading,
  invite,
  keyFor,
  modify,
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
import mark from './assets/mark.png'
import './plan-first.css'

type Panel =
  | 'edit'
  | 'ideas'
  | 'stop'
  | 'swap'
  | 'proposal'
  | 'route'
  | 'invite'
  | 'saveConsent'
  | 'copyConsent'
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

export default function PlanFirst() {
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
  const [copyStatus, setCopyStatus] = useState('')
  const allowed = useRef(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const text = useRef<HTMLTextAreaElement>(null)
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
  async function copy() {
    if (!activeDate(plan)) {
      setError('The start time has passed. Choose a future date before copying the invitation.')
      show('error')
      return
    }
    if (!allowed.current) {
      show('copyConsent')
      return
    }
    // The field must be mounted and the clipboard call must stay in the user gesture.
    if (panel === 'copyConsent') flushSync(() => show('invite'))
    const field = text.current
    if (!field) return
    try {
      await navigator.clipboard.writeText(field.value)
      if (field.isConnected) setCopyStatus('Copied to your clipboard. Nothing was sent.')
    } catch {
      if (!field.isConnected) return
      field.focus()
      field.select()
      setCopyStatus('Clipboard unavailable. The draft is selected so you can copy it manually.')
    }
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
              <p className="reason">No other stop fits this spot. Try a different budget or mood.</p>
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
            <p>{detail}</p>
            <Stops plan={next} />
            <div className="diff">
              {total(next) === total(plan) ? cost(plan) : `~$${total(plan)} → ~$${total(next)} for two`}
            </div>
            <p className="hint">
              {date(next)} · {time(next.start)} – {time(next.start + next.length)} ·{' '}
              {duration(next.length)}. Verify hours, prices and travel times.
            </p>
          </Sheet>
        )
      }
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
              This is a stop list, not live directions. Opening Google Maps shares the public stops with
              Google.
            </p>
          </Sheet>
        )
      case 'invite':
        return (
          <Sheet
            label="Private draft"
            title="Preview invite"
            close={close}
            actions={
              <>
                <button className="alt" onClick={close}>
                  Close draft
                </button>
                <button className="main" onClick={() => void copy()}>
                  Copy invite <Icon name="copy" size={16} />
                </button>
              </>
            }
          >
            <p>Only the public stops and timing are in the draft. Your budget stays private.</p>
            <textarea ref={text} rows={6} aria-label="Invitation text" value={invite(plan)} readOnly />
            <p role="status" className="hint">
              {copyStatus || 'Nothing is sent. Copy the text and edit it in your own messages.'}
            </p>
          </Sheet>
        )
      case 'copyConsent':
      case 'saveConsent':
        return (
          <Consent
            back={() => show(panel === 'copyConsent' ? 'invite' : null)}
            proceed={() => {
              allowed.current = true
              if (panel === 'copyConsent') void copy()
              else updateBooks(plan, 'save')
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
              <p>No saved plans yet. Use the bookmark on the cover to save one here.</p>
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
            <p className="hint">Looking for a plan from the full planner? Its saved list is separate.</p>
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
              This browser’s storage is blocked or full. You can still review the plan and preview an
              invitation.
            </p>
          </Sheet>
        )
      case 'safety':
        return (
          <Sheet label="Meet in public" title="Planning safely" close={close}>
            <p>
              Meet at the public entrance of {names(plan)[0]}. Share your plans with someone you trust,
              arrange your own way home, and check the route in advance.
            </p>
            <Stops plan={plan} addresses />
            <p>
              If you need to leave, go to a staffed public place and call someone you trust. If you’re in
              immediate danger in the U.S., call 911. LumaDate cannot call or alert anyone.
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
              <b>Start with an example.</b>Set a Portland neighborhood, date, time, budget and mood. Tap
              any stop for its address or to swap it.
            </p>
            <p className="tip">
              <b>Preview first.</b>Suggestions use local rules, not live AI. A new suggestion replaces
              the pending one, not the plan. Apply it or come back later.
            </p>
            <p className="tip">
              <b>Verify before going.</b>Use public meeting points. Check prices, menus, availability,
              hours, daylight, weather and travel times. LumaDate does not book, reserve, pay, message,
              or call.
            </p>
            <p className="tip">
              <b>Save on this device.</b>Only bookmarked quick plans persist here. Remove them in Saved.
              The full planner has its own list and more preferences.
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
      <header className="shell">
        <div className="brand">
          <img width="43" height="43" alt="" src={mark} />
          LumaDate
        </div>
        <span className="city">
          <Icon name="pin" size={17} />
          Portland, OR
        </span>
        <button id="saved" onClick={() => show('library')}>
          <Icon name="save" size={18} />
          Saved{books.length ? ` (${books.length})` : ''}
        </button>
      </header>
      <main className="shell" id="board">
        <section className="cover">
          <div className="scene" />
          <div className="intro">
            <div className="eyebrow">
              <span>{example ? 'Sample plan' : 'Your plan'}</span>
              <i />
              {areas[plan.area]}
            </div>
            <h1 tabIndex={-1} ref={titleRef}>
              {first} <em>&amp; {last}</em>
            </h1>
            <div className="meta">
              <span>
                <Icon name="cal" size={17} />
                {date(plan)}
              </span>
              <span>
                <Icon name="clock" size={17} />
                {duration(plan.length)}
              </span>
              <span>{cost(plan)}</span>
            </div>
          </div>
          <button
            className={saved ? 'save marked' : 'save'}
            onClick={toggle}
            aria-pressed={saved}
            aria-label={saved ? 'Remove saved plan' : 'Save plan'}
          >
            <Icon name="save" size={21} />
          </button>
        </section>
        <div className="layout">
          <section className="run">
            <div className="row">
              <h2>Your {plan.start < 720 ? 'morning' : plan.start < 960 ? 'afternoon' : 'evening'}</h2>
              <button className="stroked" onClick={edit}>
                <Icon name="edit" size={17} />
                Edit plan
              </button>
            </div>
            {expired && (
              <p className="notice">
                This start time has passed. Edit the date before inviting someone.
              </p>
            )}
            <ol id="stops">
              {plan.stops.map((id, k) => {
                const v = venues[id],
                  [hour, suffix] = at(plan, k).split(' ')
                return (
                  <li key={id}>
                    <time>
                      {hour}
                      <small>{suffix}</small>
                    </time>
                    <span className="station">
                      <Icon name={v.kind} size={21} />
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
                      <Icon name="next" size={18} />
                    </button>
                  </li>
                )
              })}
            </ol>
            <div className="under">
              <button className="plain" onClick={() => show('route')}>
                <Icon name="fold" size={17} />
                View route
              </button>
              {previous && (
                <button
                  className="plain"
                  onClick={() => {
                    finish(previous.plan, previous.example, 'Change undone')
                    setPrevious(null)
                  }}
                >
                  <Icon name="undo" size={16} />
                  Undo change
                </button>
              )}
              <button
                className="plain"
                onClick={() => {
                  setDraft(plan)
                  show('ideas')
                }}
              >
                <Icon name="swap" size={17} />
                Other ideas
              </button>
            </div>
          </section>
          <aside>
            <div className="helper">
              <h2>
                <Icon name="star" size={21} /> Fine-tune the plan
              </h2>
              <div className="tools">
                {(Object.keys(quickLabels) as Quick[]).map((kind) => (
                  <button key={kind} onClick={() => quick(kind)}>
                    {quickLabels[kind]}
                  </button>
                ))}
              </div>
              {pending && (
                <button className="plain" onClick={() => show('proposal')}>
                  Review pending change <Icon name="next" size={15} />
                </button>
              )}
            </div>
            <div className="cta">
              <button
                className="main"
                onClick={() => {
                  if (!activeDate(plan)) {
                    edit()
                    return
                  }
                  setCopyStatus('')
                  show('invite')
                }}
              >
                {expired ? 'Choose a new date' : 'Preview invite'} <Icon name="share" size={20} />
              </button>
            </div>
            <p className="note">
              {example ? 'Example only. ' : ''}Check hours, travel time and prices before you go. Nothing
              is booked.
            </p>
          </aside>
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
            <a className="full" href="?mode=full">
              Full planner
            </a>
            <a href="privacy.html">Privacy</a>
            <a href="terms.html">Terms</a>
            <a href="support.html">Support</a>
            <a href="feedback.html">Feedback</a>
          </nav>
        </footer>
      </main>
      {overlay()}
      <div role="status" id="status">
        {notice}
      </div>
    </>
  )
}
