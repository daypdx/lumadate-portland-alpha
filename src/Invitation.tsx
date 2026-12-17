import { useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { activeDate, invite, type Plan } from './evening'
import { Consent, Sheet } from './PlannerSheet'
import { PlanIcon as Icon } from './PlanIcon'
import { drawInvite } from './postcard'

type InviteAction = 'copy' | 'preview' | 'download'

export function Invitation({
  plan,
  allowed,
  close,
  expired,
}: {
  plan: Plan
  allowed: RefObject<boolean>
  close: () => void
  expired: () => void
}) {
  const field = useRef<HTMLTextAreaElement>(null)
  const [status, setStatus] = useState('')
  const [art, setArt] = useState('')
  const [mode, setMode] = useState<'text' | 'card'>('text')
  const [pending, setPending] = useState<InviteAction | null>(null)
  const [loading, load] = useState(false)
  const [failed, setFailed] = useState(false)
  const card = mode === 'card'
  async function preview() {
    setMode('card')
    setStatus('')
    if (art || loading) return
    load(true)
    setFailed(false)
    try {
      setArt(await drawInvite(plan))
    } catch {
      setFailed(true)
    } finally {
      load(false)
    }
  }
  async function perform(action: InviteAction) {
    if (!activeDate(plan)) {
      expired()
      return
    }
    if (!allowed.current) {
      setPending(action)
      return
    }
    if (action === 'preview') return preview()
    if (action === 'download') {
      if (!art) return
      const link = document.createElement('a')
      link.href = art
      link.download = `LumaDate-${plan.day}.png`
      document.body.append(link)
      link.click()
      link.remove()
      setStatus('Download requested. Nothing was sent.')
      return
    }
    const input = field.current
    if (!input) return
    try {
      await navigator.clipboard.writeText(input.value)
      if (input.isConnected) setStatus('Copied to your clipboard. Nothing was sent.')
    } catch {
      if (input.isConnected) {
        input.focus()
        input.select()
        setStatus('Clipboard unavailable. The draft is selected so you can copy it manually.')
      }
    }
  }
  if (pending)
    return (
      <Consent
        back={() => setPending(null)}
        proceed={() => {
          allowed.current = true
          // Remount the text field in this gesture for clipboard access and selection fallback.
          if (pending === 'copy') flushSync(() => setPending(null))
          else setPending(null)
          void perform(pending)
        }}
      />
    )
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
          <button
            className="main"
            disabled={card && !art}
            onClick={() => void perform(card ? 'download' : 'copy')}
          >
            {card ? 'Download card' : 'Copy invite'}
            <Icon name={card ? 'download' : 'copy'} size={17} />
          </button>
        </>
      }
    >
      <div className="switch" role="group" aria-label="Invitation format">
        <button
          aria-pressed={!card}
          onClick={() => {
            setMode('text')
            setStatus('')
          }}
        >
          Text invite
        </button>
        <button aria-pressed={card} onClick={() => void perform('preview')}>
          Postcard
        </button>
      </div>
      {card ? (
        art ? (
          <img className="postcard" alt={invite(plan)} src={art} />
        ) : (
          <p role="status">
            {failed
              ? 'The picture couldn’t load. Try again or use the text invite.'
              : 'Preparing your postcard…'}
          </p>
        )
      ) : (
        <>
          <p>Only the public stops and timing are in the draft. Your budget stays private.</p>
          <textarea ref={field} rows={6} aria-label="Invitation text" value={invite(plan)} readOnly />
        </>
      )}
      <p role="status" className="hint">
        {status ||
          (card
            ? 'PNG with public places and times only. Download it to share yourself.'
            : 'Nothing is sent. Copy the text and edit it in your own messages.')}
      </p>
    </Sheet>
  )
}
