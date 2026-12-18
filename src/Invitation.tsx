import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { activeDate, invite, type Plan } from './evening'
import { Consent, Sheet } from './PlannerSheet'
import { PlanIcon as Icon } from './PlanIcon'
import { drawInvite } from './postcard'

type InviteAction = 'copy' | 'preview' | 'share'
type Card = { file: File; url: string; shareable: boolean }

function canShare(file: File) {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true
  } catch {
    return false
  }
}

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
  const [art, setArt] = useState<Card | null>(null)
  const [sharing, setSharing] = useState(false)
  const live = useRef(false)
  const picture = useRef('')
  useLayoutEffect(() => {
    live.current = true
    return () => {
      live.current = false
      if (picture.current) URL.revokeObjectURL(picture.current)
    }
  }, [])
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
      const file = await drawInvite(plan)
      if (!live.current) return
      if (!activeDate(plan)) return expired()
      picture.current = URL.createObjectURL(file)
      setArt({ file, url: picture.current, shareable: canShare(file) })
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
    if (action === 'share') {
      if (!art?.shareable || sharing) return
      setSharing(true)
      try {
        // Keep the share call in this tap, with only the reviewed PNG.
        await navigator.share({ files: [art.file] })
        setStatus('Check your chosen app or sharing options to confirm.')
      } catch (error) {
        setStatus(
          error instanceof Error && error.name === 'AbortError'
            ? 'Sharing closed. Your postcard is still here.'
            : 'Sharing unavailable. Download the card or press and hold the image.',
        )
      } finally {
        setSharing(false)
      }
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
  const download = art && (
    <a
      className={art.shareable ? 'card-link' : 'main'}
      href={art.url}
      download={art.file.name}
      onClick={(event) => {
        if (!allowed.current || sharing || !activeDate(plan)) {
          event.preventDefault()
          if (!activeDate(plan)) expired()
          return
        }
        setStatus('Download requested. Check Downloads or press and hold the image.')
      }}
    >
      Download card <Icon name="download" size={17} />
    </a>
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
          {card && art && !art.shareable ? (
            download
          ) : (
            <button
              className="main"
              disabled={card && (!art || sharing)}
              onClick={() => void perform(card ? 'share' : 'copy')}
            >
              {card ? 'Save or share' : 'Copy invite'}
              <Icon name={card ? 'share' : 'copy'} size={17} />
            </button>
          )}
        </>
      }
    >
      <div className="switch" role="group" aria-label="Invitation format">
        <button
          disabled={sharing}
          aria-pressed={!card}
          onClick={() => {
            setMode('text')
            setStatus('')
          }}
        >
          Text invite
        </button>
        <button disabled={sharing} aria-pressed={card} onClick={() => void perform('preview')}>
          Postcard
        </button>
      </div>
      {card ? (
        art ? (
          <img className="postcard" alt={invite(plan)} src={art.url} />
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
          <textarea
            ref={field}
            rows={6}
            aria-label="Invitation text"
            value={invite(plan)}
            readOnly
          />
        </>
      )}
      <div className={card && art ? 'card-help' : undefined}>
        <p role="status" className="hint">
          {status ||
            (card
              ? art
                ? 'Press and hold the image to see save options.'
                : 'PNG with public places and times only.'
              : 'Nothing is sent. Copy the text and edit it in your own messages.')}
        </p>
        {card && art?.shareable && download}
      </div>
    </Sheet>
  )
}
