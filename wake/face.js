import { adjust, formatTime, range, repeats } from './plan.js'

const titles = ['Wake by', 'Wake window', 'Repeat']
const scenes = ['morning', 'dusk', 'aurora']
const accents = [0xffc294, 0xc6c8ff, 0x93ead6]
const glyph = ['rise', 'moon', 'repeat']
const white = 0xfffcfa
const dim = 0xbcbcc9

function image(name, x, y, w, h, tap) {
  return { type: 'image', name, x, y, w, h, tap }
}

function label(text, cx, cy, size, w, color = white, tap = undefined) {
  const h = Math.ceil(size * 1.42)
  return { type: 'label', text, size, color, tap, x: cx - w / 2, y: cy - Math.round(h / 2), w, h }
}

function pill(page, editing) {
  const name = (editing ? 'done' : 'edit') + page
  return {
    type: 'button', name, text: editing ? 'Save' : ['Edit time', 'Edit window', 'Edit days'][page],
    tap: editing ? 'save' : 'edit', x: editing ? 144 : 125, y: editing ? 341 : 353,
    w: editing ? 192 : 230, h: editing ? 66 : 68, size: editing ? 28 : 26,
    color: editing ? 0x141116 : white
  }
}

function heading(page) {
  // Optical advances at 27px, including a 9px gap after the icon.
  const width = [108, 173, 91][page]
  const left = Math.round((480 - width - 45) / 2)
  return [
    image(glyph[page], left, 49, 36, 36),
    label(titles[page], left + 45 + width / 2, 68, 27, width + 10, accents[page])
  ]
}

function status() {
  return label('No alarm set', 240, 442, 20, 176, dim)
}

function face(plan, page, side) {
  const color = accents[page]
  const result = [image(scenes[page], 0, 0, 480, 480), ...heading(page)]
  if (page === 0) {
    result.push(label(formatTime(plan.at), 240, 147, 126, 404, white, 'edit'))
  } else if (page === 1) {
    // Center the number and unit together, with a 12px optical gap.
    const span = plan.length === 5 ? 70 : plan.length === 10 || plan.length === 15 ? 120 : 148
    result.push(label(String(plan.length), 191, 146, 126, 170, white, 'edit'))
    result.push(label('min', 246 + span / 2, 170, 49, 100, color, 'edit'))
  } else {
    result.push(label(repeats[plan.repeat], 240, 144, 72, 398, white, 'edit'))
  }
  const caption = [
    repeats[plan.repeat] + '  ·  ' + plan.length + ' min window',
    range(plan),
    ['Monday to Friday', 'Monday to Sunday', 'Saturday and Sunday'][plan.repeat]
  ]
  result.push(label(caption[page], 240, 226, page === 1 ? 29 : 24, 400, 0xeceaf6, 'edit'))
  if (side) {
    result.push(label(range(plan), 240, 367, 36, 320))
    result.push(label('Tap to open', 240, 408, 22, 220, color))
  } else {
    result.push(image('pager' + page, 448, 212, 22, 56))
    result.push(pill(page, false))
  }
  result.push(status())
  return result
}

function editor({ screen, draft, editing, error }) {
  const accent = accents[screen]
  const art = []
  art.push(image('sheet' + screen, 0, 0, 480, 480), ...heading(screen))
  const value = (plan, field) => {
    if (field === 'days') return repeats[plan.repeat]
    if (field === 'window') return plan.length + ' min'
    const time = formatTime(plan.at)
    return field === 'hour' ? time.slice(0, 2) : time.slice(3)
  }
  const columns = screen === 0 ? ['hour', 'minute'] : [editing]
  if (!screen) art.push(label(':', 240, 194, 74, 28))
  for (const field of columns) {
    const selected = field === editing
    const x = field === 'hour' ? 145 : field === 'minute' ? 335 : 240
    const w = columns.length > 1 ? 146 : 372
    const size = field === 'days' ? 60 : field === 'window' ? 79 : 97
    for (const delta of [-1, 1]) {
      const adjacent = adjust(draft, field, delta)
      const text = value(adjacent, field)
      if (text !== value(draft, field)) art.push(label(text, x, 198 + 80 * delta, 32, w, selected ? dim : 0x636882, selected ? delta : field))
    }
    if (selected) art.push({
      type: 'box', x: x - w / 2, y: 143, w, h: 110, radius: columns.length > 1 ? 32 : 55,
      color: [0x402a25, 0x29274d, 0x103635][screen]
    })
    const other = field === 'hour' ? 'minute' : 'hour'
    art.push(label(value(draft, field), x, 198, size, w, selected ? accent : white,
      columns.length > 1 ? (selected ? other : field) : undefined))
  }
  const help = ['Tap to switch fields', range(draft), ['Mon to Fri', 'Mon to Sun', 'Sat and Sun'][draft.repeat]]
  art.push(label(error || help[screen], 240, 315, 23, 348, error ? 0xff9879 : white))
  art.push(pill(screen, true))
  art.push(label('Cancel', 240, 433, 24, 168, dim, 'back'))
  return art
}

export function scene(state, surface = 'watch') {
  const p = state.plan
  if (surface === 'card') {
    return [
      image('card', 0, 0, 480, 240),
      image('rise', 28, 20, 36, 36),
      label('Wake by', 122, 39, 25, 114, accents[0]),
      label(formatTime(p.at), 131, 99, 75, 254),
      label(repeats[p.repeat] + '  ·  ' + p.length + ' min', 141, 164, 24, 268),
      label('No alarm set', 98, 203, 20, 161, dim)
    ]
  }
  if (surface === 'side') return face(p, 0, true)
  return state.editing ? editor(state) : face(p, state.screen, false)
}
