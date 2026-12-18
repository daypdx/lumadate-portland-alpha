import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { stamp, unsafe, type Report } from './snapshot'
export function Source({ url, children }: { url: string; children: ReactNode }) {
  return !url || unsafe(url) ? (
    <span>{children}</span>
  ) : (
    <a target="_blank" rel="noopener noreferrer" href={url}>
      {children} ↗
    </a>
  )
}
export function WarningList({ items }: { items: string[] }) {
  const all = [...new Set(items.filter(Boolean))]
  return all.length ? (
    <div className="ds-warn">
      {all.map((t) => (
        <p key={t}>{t}</p>
      ))}
    </div>
  ) : null
}
export function Findings({ data, reveal = false }: { data: Report; reveal?: boolean }) {
  const title = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const heading = title.current,
      dialog = heading?.closest('dialog')
    if (!reveal || !heading || !dialog?.open) return
    heading.focus({ preventScroll: true })
    const top = dialog.querySelector('.paneltop')!.getBoundingClientRect().bottom
    dialog.scrollTop += heading.getBoundingClientRect().top - top - 12
  }, [data, reveal])
  return (
    <section className="ds-report" aria-live="polite">
      <strong ref={title} tabIndex={-1}>
        {data.blocked
          ? 'Don’t rely on this plan'
          : data.uncertain
            ? 'A few things to confirm'
            : 'No timing conflicts found'}
      </strong>
      <small> Schedule reviewed {stamp(data.checked)} PT</small>
      {data.lines.map((t, i) => (
        <p key={i}>{t}</p>
      ))}
      <WarningList items={data.warnings} />
      <p>
        Regular hours aren’t a booking. Confirm special hours, prices, accessibility, age limits and
        entry.
      </p>
    </section>
  )
}
