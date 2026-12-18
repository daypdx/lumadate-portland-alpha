import { areas, at, date, heading, names, type Plan } from './evening'
import { imageFor } from './Guide'

// Draw only public fields. No serialised plan, prices, personal notes, or network service.
export async function drawInvite(plan: Plan) {
  const photo = new Image()
  photo.src = imageFor(plan.stops)
  await Promise.all([
    photo.decode(),
    document.fonts.load('500 90px Newsreader'),
    document.fonts.load('italic 500 90px Newsreader'),
    document.fonts.load('600 44px "DM Sans"'),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  if (!c) throw new Error('Cannot draw postcard')
  const ink = '#172e34',
    red = '#bb3d29',
    pine = '#16594f'
  c.fillStyle = '#faf7ef'
  c.fillRect(0, 0, 1080, 1350)
  function text(str: string, x: number, y: number, font: string, color = ink, width = 940) {
    if (!c) return
    c.fillStyle = color
    c.font = font
    c.fillText(str, x, y, width)
  }
  text('LumaDate', 56, 87, '500 55px Newsreader')
  c.textAlign = 'right'
  text('PORTLAND, OR    /    FOR TWO', 1020, 82, '700 26px "DM Sans"', pine)
  c.textAlign = 'left'
  c.drawImage(
    photo,
    0,
    photo.naturalHeight * 0.22,
    photo.naturalWidth,
    photo.naturalHeight * 0.75,
    56,
    123,
    968,
    545,
  )
  text(areas[plan.area].toUpperCase(), 56, 742, '700 30px "DM Sans"', pine)
  const [a, b] = heading(plan).split(' & ')
  let size = 103
  const measure = () => {
    c.font = `500 ${size}px Newsreader`
    const first = c.measureText(a).width
    c.font = `italic 500 ${size}px Newsreader`
    return first + c.measureText(' & ' + b).width
  }
  while (size > 48 && measure() > 956) size--
  text(a, 54, 860, `500 ${size}px Newsreader`)
  const left = c.measureText(a).width
  text(' & ' + b, 54 + left, 860, `italic 500 ${size}px Newsreader`, red)
  text(
    date(plan, true) + ', ' + plan.day.slice(0, 4) + '  ·  Portland time',
    56,
    929,
    '500 36px "DM Sans"',
  )
  const stops = names(plan)
  stops.forEach((place, i) => {
    const y = 974 + i * 89 + (3 - stops.length) * 31
    c.fillStyle = '#bdc8bd'
    c.fillRect(56, y, 968, 2)
    text(at(plan, i), 56, y + 58, '700 34px "DM Sans"', pine, 174)
    text(place, 270, y + 58, '600 40px "DM Sans"', ink, 740)
  })
  text('Want to go together? I’ll check the details first.', 56, 1290, 'italic 500 46px Newsreader', red)
  // Prepare one bounded PNG before the next tap. Async canvas encoding sometimes
  // held the preview for several seconds on this Mac, even after image decode.
  const prefix = 'data:image/png;base64,'
  const encoded = canvas.toDataURL('image/png')
  if (!encoded.startsWith(prefix) || encoded.length === prefix.length) throw new Error('Postcard unavailable')
  const binary = atob(encoded.slice(prefix.length))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new File([bytes], `LumaDate-${plan.day}.png`, { type: 'image/png' })
}
