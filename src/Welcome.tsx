import { PlanIcon } from './PlanIcon'
import { StudioBrand } from './StudioBrand'
import scene from './assets/record-date.webp'
import './welcome.css'

export default function Welcome() {
  return (
    <main className="welcome">
      <div className="welcome-top">
        <StudioBrand />
        <span className="welcome-city">
          <PlanIcon name="pin" size={17} /> Portland, OR
        </span>
      </div>
      <img
        className="welcome-art"
        src={scene}
        width="1440"
        height="1472"
        fetchPriority="high"
        alt="Two people picking out a record together as the sun sets over Portland."
      />
      <section aria-labelledby="welcome-title" className="welcome-copy">
        <h1 id="welcome-title">
          You’ve got a date. <em>Now what?</em>
        </h1>
        <p>
          Tell us what you both enjoy, your budget, and how much time you have. We’ll help you plan
          something worth remembering.
        </p>
        <div className="welcome-action">
          <a className="main" href="#portland">
            Plan our date <PlanIcon name="arrow" size={23} />
          </a>
          <small>No account needed.</small>
        </div>
      </section>
    </main>
  )
}
