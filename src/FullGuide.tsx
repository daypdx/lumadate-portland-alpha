import { PlanIcon, type SymbolName } from './PlanIcon'
import { StudioBrand } from './StudioBrand'

const prints: Record<string, string> = {
  'jazz-sushi-bookstore-evening': 'pearl',
  'coffee-art-low-pressure': 'coffee',
  'portland-park-restaurant-walk': 'grove',
  'pottery-class-coffee': 'coffee',
  'comedy-mocktails': 'supper',
}

export function PlanPrint({ planId }: { planId: string }) {
  return <img className="plan-print" src={import.meta.env.BASE_URL + `prints/${prints[planId] ?? 'pearl'}.webp`} alt="" />
}

export function GuideHeader({ saved, onSaved, onHome }: {
  saved?: number
  onSaved?: () => void
  onHome?: () => void
}) {
  return (
    <header className="topbar">
      {onHome ? (
        <button className="guide-home" type="button" onClick={onHome} aria-label="LumaDate full planner home">
          <StudioBrand />
        </button>
      ) : <StudioBrand />}
      <span className="guide-edition">Full planner</span>
      <a className="quick-link" href="./#quick">Quick planner <PlanIcon name="ext" size={16} /></a>
      {onSaved && (
        <button type="button" className="saved-link" onClick={onSaved}>
          <PlanIcon name="save" size={17} />Saved ({saved})
        </button>
      )}
    </header>
  )
}

export function GuideCover({ onBuild, onExample }: { onBuild: () => void; onExample: () => void }) {
  return (
    <section className="guide-cover">
      <div className="cover-copy">
        <span className="eyebrow">Portland controlled alpha</span>
        <h1>Make a date<br />with <em>Portland.</em></h1>
        <p>Pick a neighborhood, a mood and a budget. Compare three ways to spend time together, each with a public meeting spot and a backup.</p>
        <div className="welcome-actions">
          <button type="button" className="primary" onClick={onBuild}>Build my plan <PlanIcon name="arrow" /></button>
          <button type="button" className="secondary" onClick={onExample}>Preview an example</button>
        </div>
      </div>
      <figure className="guide-plate">
        <img src={import.meta.env.BASE_URL + 'prints/pearl.webp'} alt="Illustrated bookstore window in Portland’s Pearl District" />
        <figcaption><PlanIcon name="pin" size={16} /> Pearl District <span>Portland, OR</span></figcaption>
      </figure>
    </section>
  )
}

type Section = 'itinerary' | 'adjust' | 'alerts' | 'safety'
const sections: [Section, string, SymbolName][] = [
  ['itinerary', 'Itinerary', 'fold'],
  ['adjust', 'Adjust', 'edit'],
  ['alerts', 'Alerts', 'clock'],
  ['safety', 'Safety', 'share'],
]

export function GuideNav({ active, safety, onSelect }: {
  active: Section | 'options' | 'venue'
  safety: boolean
  onSelect: (section: Section) => void
}) {
  return (
    <nav className="guide-nav" aria-label="LumaDate navigation">
      {sections.map(([section, label, icon]) => {
        if (section === 'safety' && !safety) return null
        const current = active === section || (active === 'venue' && section === 'adjust')
        return (
          <button type="button" key={section} aria-current={current ? 'page' : undefined} onClick={() => onSelect(section)}>
            <PlanIcon name={icon} />{label}
          </button>
        )
      })}
    </nav>
  )
}
