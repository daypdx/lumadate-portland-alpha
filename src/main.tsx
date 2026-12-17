import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './studio.css'

// Share the type and palette; lazy-load each planner's controls.
const query = new URLSearchParams(window.location.search)
const detailed = query.get('mode') === 'full' || query.has('aiPreview')
const root = createRoot(document.getElementById('root')!)

async function start() {
  if (detailed) await import('./index.css')
  const { default: Planner } = detailed ? await import('./App') : await import('./PlanFirst')
  root.render(
    <StrictMode>
      <Planner />
    </StrictMode>,
  )
}

void start().catch(() => {
  root.render(
    <p>
      LumaDate couldn’t load. <a href="./">Try again</a> or{' '}
      <a href="?mode=full">open the full planner</a>.
    </p>,
  )
})
