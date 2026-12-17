import { useState } from 'react'
import { at, date, venues, type Plan } from './evening'
import { imageFor } from './Guide'
import { Sheet } from './PlannerSheet'
import { PlanIcon as Icon } from './PlanIcon'

const prompts = {
  book: 'Which book would you love to read for the first time again?',
  leaf: 'If you had a free afternoon here every week, how would you spend it?',
  dinner: 'What meal takes you right back to a favorite place?',
  cake: 'If you could bring back one childhood treat, what would it be?',
  mug: 'What’s a small part of your morning you’d miss if you skipped it?',
}
export function PocketGuide({ plan, close }: { plan: Plan; close: () => void }) {
  const [step, setStep] = useState(0)
  const place = venues[plan.stops[step]]
  const isLast = step === plan.stops.length - 1
  const external = { target: '_blank', rel: 'noopener noreferrer' }
  return (
    <Sheet
      label={`Stop ${step + 1} of ${plan.stops.length} · ${at(plan, step)}`}
      title={place.name}
      close={close}
      actions={
        <>
          {step > 0 ? (
            <button className="alt" onClick={() => setStep(step - 1)}>
              Previous stop
            </button>
          ) : (
            <button className="alt" onClick={close}>
              Close guide
            </button>
          )}
          {isLast ? (
            <button className="main" onClick={close}>
              Back to plan
            </button>
          ) : (
            <button className="main" onClick={() => setStep(step + 1)}>
              Next stop <Icon name="arrow" />
            </button>
          )}
        </>
      }
    >
      <img className="strip" alt="" src={imageFor([plan.stops[step]])} />
      <p className="address">
        <Icon name="pin" size={17} />
        {place.address}
      </p>
      <p>{place.tip}</p>
      <div className="links">
        <a href={place.map} {...external}>
          Open Maps <Icon name="ext" size={16} />
        </a>
        <a href={place.site} {...external}>
          Official site <Icon name="ext" size={16} />
        </a>
      </div>
      <div className="conversation">
        <span className="eyebrow">Something to ask</span>
        {prompts[place.kind]}
      </div>
      <p className="hint">
        {date(plan, true)} · Portland time. Move between stops yourself. No location tracking. Check
        hours and directions before going.
      </p>
    </Sheet>
  )
}
