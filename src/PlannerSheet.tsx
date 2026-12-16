import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { PlanIcon as Icon } from './PlanIcon'
import {
  activeDate,
  areas,
  at,
  budgets,
  cost,
  date,
  duration,
  durations,
  heading,
  ideas,
  keyFor,
  moods,
  names,
  portland,
  starts,
  time,
  venues,
  type Plan,
  type Preferences,
} from './evening'

export function Sheet({
  label,
  title,
  children,
  actions,
  close,
}: {
  label: string
  title: string
  children: ReactNode
  actions?: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('h2')?.focus({ preventScroll: true })
    dialog.scrollTop = 0
    return () => dialog.close()
  }, [title])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialogTitle"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const r = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom
        )
          close()
      }}
    >
      <div className="paneltop">
        <div className="eyebrow">{label}</div>
        <button className="exit" aria-label="Close" onClick={close}>
          <Icon name="x" size={21} />
        </button>
      </div>
      <div className="panelbody">
        <h2 tabIndex={-1} id="dialogTitle">
          {title}
        </h2>
        {children}
      </div>
      {actions && <div className="bar">{actions}</div>}
    </dialog>
  )
}

export function Stops({ plan, addresses = false }: { plan: Plan; addresses?: boolean }) {
  return (
    <ol className="mini route">
      {plan.stops.map((id, i) => (
        <li key={id}>
          <time>{at(plan, i)}</time>
          <span>
            {addresses ? (
              <>
                <b>{venues[id].name}</b>
                <small>{venues[id].address}</small>
              </>
            ) : (
              venues[id].name
            )}
          </span>
        </li>
      ))}
    </ol>
  )
}

export function Editor({
  initial,
  submit,
  close,
}: {
  initial: Preferences
  submit: (p: Preferences) => void
  close: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState(false)
  const field = <K extends keyof Preferences>(
    key: K,
    label: string,
    entries: [string | number, string][],
  ) => (
    <label>
      {label}
      <select
        value={draft[key]}
        onChange={(e) =>
          setDraft({
            ...draft,
            [key]: typeof draft[key] === 'number' ? Number(e.target.value) : e.target.value,
          })
        }
      >
        {entries.map(([v, s]) => (
          <option key={v} value={v}>
            {s}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <Sheet
      label="Portland, OR"
      title="Make it yours"
      close={close}
      actions={
        <button className="main" form="preferences">
          See options <Icon name="arrow" />
        </button>
      }
    >
      <p>Pick the essentials. You can still change a single stop later.</p>
      <form
        className="inputs"
        id="preferences"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!activeDate(draft)) {
            setError(true)
            event.currentTarget.querySelector('input')?.focus()
            return
          }
          submit(draft)
        }}
      >
        {field('area', 'Neighborhood', Object.entries(areas))}
        <div>
          <label>
            Date of plan
            <input
              type="date"
              min={portland().day}
              value={draft.day}
              required
              aria-invalid={error}
              aria-describedby="err"
              onChange={(e) => {
                setDraft({ ...draft, day: e.target.value })
                setError(false)
              }}
            />
          </label>
          {field(
            'start',
            'Start time',
            starts.map((t) => [t, time(t)]),
          )}
        </div>
        <div>
          {field(
            'budget',
            'Budget for two',
            budgets.map((b) => [b, `Up to $${b}`]),
          )}
          {field(
            'length',
            'Time together',
            durations.map((t) => [t, duration(t)]),
          )}
        </div>
        {field('mood', 'What sounds good?', Object.entries(moods))}
      </form>
      <p className="hint">
        Portland time. Totals are estimates for two, excluding travel. Check hours and availability
        yourself.
      </p>
      <p role="alert" id="err">
        {error ? 'Choose a future date and start time in Portland.' : ''}
      </p>
    </Sheet>
  )
}

export function Compare({
  plan,
  draft,
  select,
  back,
  close,
}: {
  plan: Plan
  draft: Preferences
  select: (q: Plan) => void
  back: () => void
  close: () => void
}) {
  const options = ideas(draft)
  const others = options.filter((q) => keyFor(q) !== keyFor(plan))
  const distinct = others
    .filter((p, i) => others.findIndex((q) => heading(q) === heading(p)) === i)
    .slice(0, 3)
  return (
    <Sheet
      label="Compare plans"
      title={
        distinct.length ? 'Pick an idea' : options.length ? 'You have the only match' : 'No exact match'
      }
      close={close}
      actions={
        <button className="alt wide" onClick={back}>
          Back
        </button>
      }
    >
      <p>
        {areas[draft.area]} · {date(draft)} · {time(draft.start)}
      </p>
      <p className="hint">
        {duration(draft.length)} · Up to ${draft.budget} for two
      </p>
      {distinct.length ? (
        <>
          <div className="picklist">
            {distinct.map((q) => (
              <button key={keyFor(q)} className="choice" onClick={() => select(q)}>
                <span>
                  <b>{heading(q)}</b>
                  <small>{names(q).join(' → ')}</small>
                </span>
                <span>{cost(q).replace(' for two', '')}</span>
                <Icon name="next" size={16} />
              </button>
            ))}
          </div>
          <p className="hint">
            Estimates for two. Choose an idea to review the stops before changing your plan.
          </p>
        </>
      ) : (
        <p className="reason">
          {draft.mood === 'dinner' && draft.start < 17 * 60
            ? 'Dinner stops start at 5 PM or later. Try a later start or “Open to ideas.”'
            : 'Try another neighborhood, a higher budget or “Open to ideas.”'}{' '}
          Your current plan hasn’t changed.
        </p>
      )}
    </Sheet>
  )
}

export function Consent({ proceed, back }: { proceed: () => void; back: () => void }) {
  const [checked, setChecked] = useState(false)
  return (
    <Sheet
      label="Guest planner"
      title="Before you continue"
      close={back}
      actions={
        <>
          <button className="alt" onClick={back}>
            Go back
          </button>
          <button
            className="main"
            disabled={!checked}
            onClick={() => {
              if (checked) proceed()
            }}
          >
            Continue
          </button>
        </>
      }
    >
      <p>Use a city or neighborhood, never a private street address.</p>
      <p>We curate venues, but you must verify hours, menus, prices, routes, and availability.</p>
      <p>LumaDate does not book, reserve, pay, message, or call.</p>
      <p className="hint">Anyone using this browser can see the plans you save.</p>
      <label className="ack">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />I
        understand this is an alpha and I will verify details before relying on a plan.
      </label>
    </Sheet>
  )
}
