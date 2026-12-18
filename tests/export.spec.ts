import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const card = (p: Page) => p.locator('img.postcard')
const note = (p: Page) => p.locator('dialog .hint[role=status]')
const lastDay = new Date('2027-01-20T18:00:00Z')
async function start(
  p: Page,
  mode: 'ok' | 'denied' | 'cancel' | 'none' | 'unsupported' | 'throws' | 'badpng' = 'ok',
) {
  const downloads: string[] = [],
    network: string[] = [],
    errors: string[] = []
  p.on('download', (dl) => downloads.push(dl.suggestedFilename()))
  p.on('request', (req) => {
    if (
      /^https?:/.test(req.url()) &&
      (!req.url().startsWith('http://127.0.0.1:') || req.url().includes('/api/'))
    )
      network.push(req.url())
  })
  p.on('pageerror', (err) => errors.push(err.message))
  await p.clock.setFixedTime(new Date('2026-12-18T17:10:00Z'))
  await p.addInitScript((mode) => {
    const log = {
      encodes: 0,
      shares: 0,
      ops: [] as string[],
      activated: false,
      keys: [] as string[],
      mime: '',
      name: '',
      same: false,
    }
    const files = new Map<string, Blob>(),
      create = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (object) => {
      const url = create(object)
      if (object instanceof Blob) files.set(url, object)
      return url
    }
    Object.assign(window, { log, files })
    const ctx = CanvasRenderingContext2D.prototype,
      draw = ctx.fillText
    ctx.fillText = function (...params) {
      if (this.canvas.width === 1080) log.ops.push(params[0])
      return draw.apply(this, params)
    }
    const cp = HTMLCanvasElement.prototype,
      toBlob = cp.toBlob,
      toDataURL = cp.toDataURL
    cp.toBlob = function (...args) {
      if (this.width === 1080) {
        log.encodes++
        if (mode === 'badpng') {
          args[0](null)
          return
        }
      }
      return toBlob.apply(this, args)
    }
    cp.toDataURL = function (...args) {
      if (this.width === 1080) {
        log.encodes++
        if (mode === 'badpng') return 'data:,'
      }
      return toDataURL.apply(this, args)
    }
    Object.defineProperties(navigator, {
      canShare: {
        value:
          mode === 'none'
            ? undefined
            : ({ files }: ShareData) => {
                if (mode === 'throws') throw new TypeError('unsupported format')
                return (
                  mode !== 'unsupported' &&
                  files?.length === 1 &&
                  files[0] instanceof File &&
                  files[0].type === 'image/png'
                )
              },
      },
      share: {
        value:
          mode === 'none'
            ? undefined
            : async (data: ShareData) => {
                log.shares++
                log.activated = navigator.userActivation.isActive
                log.keys = Object.keys(data)
                const file = data.files![0]
                log.mime = file.type
                log.name = file.name
                const preview = document.querySelector<HTMLImageElement>('img.postcard')!
                const url = URL.createObjectURL(file)
                try {
                  const handed = new Image()
                  handed.src = url
                  await handed.decode()
                  const canvas = document.createElement('canvas')
                  canvas.width = 1080
                  canvas.height = 1350
                  const c = canvas.getContext('2d')!
                  c.drawImage(preview, 0, 0)
                  const a = toDataURL.call(canvas)
                  c.clearRect(0, 0, 1080, 1350)
                  c.drawImage(handed, 0, 0)
                  log.same =
                    handed.naturalWidth === 1080 &&
                    handed.naturalHeight === 1350 &&
                    a === toDataURL.call(canvas)
                } finally {
                  URL.revokeObjectURL(url)
                }
                if (mode === 'cancel' || mode === 'denied')
                  throw new DOMException(
                    'test only',
                    mode === 'cancel' ? 'AbortError' : 'NotAllowedError',
                  )
              },
      },
      clipboard: { value: { writeText: () => Promise.reject(new Error('denied')) } },
    })
  }, mode)
  await p.goto('/#quick')
  await button(p, 'Preview invite').click()
  const text = await p.getByLabel('Invitation text').inputValue()
  await button(p, 'Postcard').click()
  await expect(button(p, 'Continue')).toBeDisabled()
  const log = () => p.evaluate(() => (window as Window & { log?: any }).log)
  const clean = async () => {
    expect(network).toEqual([])
    expect(errors).toEqual([])
    expect(await p.evaluate(() => localStorage.length)).toBe(0)
  }
  return { text, log, downloads, clean }
}
async function consent(p: Page) {
  await p.getByRole('checkbox').check()
  await button(p, 'Continue').click()
}
async function ready(p: Page) {
  await consent(p)
  await expect(card(p)).toHaveJSProperty('naturalWidth', 1080)
  await expect(card(p)).toHaveJSProperty('naturalHeight', 1350)
}

test('native share receives exactly the approved postcard on an explicit gesture', async ({
  page: p,
}) => {
  const { log, downloads, clean, text } = await start(p)
  await button(p, 'Go back').click()
  await expect(p.getByLabel('Invitation text')).toHaveValue(text)
  expect((await log()).encodes).toBe(0)
  await expect(card(p)).toHaveCount(0)
  await button(p, 'Postcard').click()
  await ready(p)
  await expect(card(p)).toHaveAttribute('alt', text)
  const before = await log()
  expect(before.encodes).toBe(1)
  expect(before.shares).toBe(0)
  const stops = await p.locator('#stops strong').allTextContents(),
    times = await p.locator('#stops time').allTextContents()
  expect(stops.length).toBeGreaterThan(0)
  for (const field of [...stops, ...times]) expect(before.ops).toContain(field)
  expect([...before.ops, text].join(' ')).not.toMatch(/\$|budget|undefined|preferences|https?:/i)
  await button(p, 'Save or share').click()
  await expect(note(p)).toContainText('sharing options')
  expect(await log()).toMatchObject({
    keys: ['files'],
    shares: 1,
    activated: true,
    mime: 'image/png',
    name: expect.stringMatching(/^LumaDate-\d{4}-\d{2}-\d{2}\.png$/),
    same: true,
  })
  await expect(note(p)).not.toContainText(/sent|saved|delivered/i)
  expect(downloads).toEqual([])
  await clean()
})

for (const mode of ['none', 'unsupported', 'throws', 'ok'] as const) {
  test(`real local PNG download, manual save option and revocation: ${mode}`, async ({
    page: p,
  }) => {
    const { log, downloads, clean } = await start(p, mode)
    await ready(p)
    await expect(button(p, 'Save or share')).toHaveCount(mode === 'ok' ? 1 : 0)
    const link = p.getByRole('link', { name: 'Download card', exact: true })
    await expect(note(p)).toContainText(/press and hold/i)
    const url = await card(p).getAttribute('src')
    await expect(link).toHaveAttribute('href', url!)
    expect(downloads).toHaveLength(0)
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 4500 }), link.click()])
    expect(await dl.failure()).toBeNull()
    expect(dl.suggestedFilename()).toMatch(/^LumaDate-\d{4}-\d{2}-\d{2}\.png$/)
    const data = await readFile((await dl.path())!)
    expect(data.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([1080, 1350])
    expect((await log()).shares).toBe(0)
    const digest = await p.evaluate(async (url) => {
      const bytes = await (window as unknown as { files: Map<string, Blob> }).files
        .get(url!)!
        .arrayBuffer()
      return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
        .map((a) => a.toString(16).padStart(2, '0'))
        .join('')
    }, url)
    expect(createHash('sha256').update(data).digest('hex')).toEqual(digest)
    await expect(note(p)).toContainText('Download requested')
    expect(downloads).toHaveLength(1)
    await button(p, 'Text invite').click()
    await button(p, 'Postcard').click()
    expect((await log()).encodes).toBe(1)
    await button(p, 'Close draft').click()
    expect(
      await p.evaluate(async (url) => {
        try {
          const img = new Image()
          img.src = url!
          await img.decode()
          return false
        } catch {
          return true
        }
      }, url),
    ).toBe(true)
    await clean()
  })
}
for (const mode of ['cancel', 'denied'] as const) {
  test(`share ${mode} keeps postcard and does not auto-download`, async ({ page: p }) => {
    const { log, downloads, clean } = await start(p, mode)
    await ready(p)
    await button(p, 'Save or share').click()
    await expect(note(p)).toContainText(
      mode === 'cancel' ? 'Sharing closed' : 'Sharing unavailable',
    )
    await expect(card(p)).toBeVisible()
    await expect(button(p, 'Save or share')).toBeEnabled()
    await expect(p.getByRole('link', { name: 'Download card' })).toBeVisible()
    expect(downloads).toEqual([])
    expect((await log()).shares).toBe(1)
    await clean()
  })
}
for (const step of ['Continue', 'Save or share', 'Download card']) {
  test(`expired draft blocks ${step}`, async ({ page: p }) => {
    const { log, downloads, clean } = await start(p)
    if (step === 'Continue') await p.getByRole('checkbox').check()
    else await ready(p)
    await p.clock.setFixedTime(lastDay)
    if (step === 'Download card') await p.getByRole('link', { name: step }).click()
    else await button(p, step).click()
    await expect(p.getByRole('dialog').getByText(/start time has passed/)).toBeVisible()
    await expect(card(p)).toHaveCount(0)
    expect((await log()).shares).toBe(0)
    expect((await log()).encodes).toBe(step === 'Continue' ? 0 : 1)
    expect(downloads).toEqual([])
    await clean()
  })
}
test('failed encoding leaves text available and clipboard rejection selects the draft', async ({
  page: p,
}) => {
  const { downloads, log, text, clean } = await start(p, 'badpng')
  await consent(p)
  await expect(p.getByText(/picture couldn’t load/)).toBeVisible()
  await expect(card(p)).toHaveCount(0)
  await expect(p.getByRole('link', { name: 'Download card' })).toHaveCount(0)
  await button(p, 'Text invite').click()
  await button(p, 'Copy invite').click()
  await expect(note(p)).toContainText('selected')
  expect(
    await p
      .getByLabel('Invitation text')
      .evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd)),
  ).toEqual(text)
  expect(downloads).toEqual([])
  expect((await log()).shares).toBe(0)
  await clean()
})
test('short screens keep the save instructions and picture above the action bar', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 568 })
  const { clean } = await start(p)
  await ready(p)
  for (const [w, h] of [
    [320, 568],
    [360, 640],
    [390, 664],
    [375, 725],
    [375, 741],
    [390, 844],
    [1366, 768],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    await p.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})))
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
    })
    const boxes = await p.evaluate(() => {
      const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      const d = document.querySelector('dialog')!
      return {
        cover: rect('.card-help').bottom - rect('.bar').top,
        top: rect('.paneltop').bottom - rect('.postcard').top,
        over: d.scrollWidth - d.clientWidth,
        lower: rect('.bar').bottom - window.innerHeight,
      }
    })
    expect(
      Math.max(...Object.values(boxes)),
      `${w}x${h}: ${JSON.stringify(boxes)}`,
    ).toBeLessThanOrEqual(1)
  }
  await clean()
})
test('ordinary browser downloads the approved PNG without any share emulation', async ({
  page: p,
}) => {
  await p.clock.setFixedTime(new Date('2026-12-18T17:10:00Z'))
  await p.goto('/')
  await p.getByRole('link', { name: 'Plan our date' }).click()
  await button(p, 'Quick planner').click()
  await button(p, 'Preview invite').click()
  await button(p, 'Postcard').click()
  await ready(p)
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 4500 }),
    p.getByRole('link', { name: 'Download card' }).click(),
  ])
  expect(await dl.failure()).toBeNull()
  expect(dl.suggestedFilename()).toMatch(/^LumaDate-\d{4}-\d\d-\d\d\.png$/)
  const bytes = await readFile((await dl.path())!)
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1080, 1350])
})
test('guest can leave an invitation open, go Back to welcome and resume safely', async ({
  page: p,
}) => {
  await p.clock.setFixedTime(new Date('2026-12-18T17:10:00Z'))
  await p.goto('/')
  await p.getByRole('link', { name: 'Plan our date' }).click()
  await button(p, 'Quick planner').click()
  await button(p, 'Preview invite').click()
  const text = await p.getByLabel('Invitation text').inputValue()
  await p.goBack()
  await expect(p.getByRole('link', { name: 'Plan our date' })).toBeVisible()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await p.goForward()
  await expect(p.getByLabel('Invitation text')).toHaveValue(text)
})
