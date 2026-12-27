export const initial = { at: 420, length: 30, repeat: 0 }
export const repeats = ['Weekdays', 'Every day', 'Weekends']
export const windows = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90]

function cycle(i, size) {
  return ((i % size) + size) % size
}

export function parsePlan(raw) {
  try {
    const saved = JSON.parse(raw)
    if (saved && Number.isInteger(saved.at) && saved.at >= 0 && saved.at < 1440 &&
        windows.includes(saved.length) && Number.isInteger(saved.repeat) && repeats[saved.repeat]) {
      return { at: saved.at, length: saved.length, repeat: saved.repeat }
    }
  } catch {
    // An interrupted save can leave malformed JSON.
  }
  return { ...initial }
}

export function formatTime(at) {
  const t = cycle(at, 1440)
  return ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + t % 60).slice(-2)
}

export function range(plan) {
  return formatTime(plan.at - plan.length) + ' - ' + formatTime(plan.at)
}

export function openPlan(plan) {
  return { plan, screen: 0, editing: null, draft: null, error: '' }
}

export function adjust(plan, field, steps) {
  const p = { ...plan }
  const hours = Math.floor(p.at / 60)
  const minutes = p.at % 60
  if (field === 'hour') p.at = cycle(hours + steps, 24) * 60 + minutes
  if (field === 'minute') p.at = hours * 60 + cycle(minutes + steps, 60)
  if (field === 'window') {
    const i = Math.max(0, Math.min(windows.length - 1, windows.indexOf(p.length) + steps))
    p.length = windows[i]
  }
  if (field === 'days') p.repeat = cycle(p.repeat + steps, repeats.length)
  return p
}

export function change(state, action, persist) {
  if (action === 'save' && state.draft) {
    if (!persist(state.draft)) return { ...state, error: 'Could not save. Try again.' }
    return { ...openPlan(state.draft), screen: state.screen }
  }
  if (action === 'back') return { ...openPlan(state.plan), screen: state.screen }
  if (action === 'edit' && !state.editing) {
    return { ...state, editing: ['hour', 'window', 'days'][state.screen], draft: { ...state.plan } }
  }
  if ((action === 'minute' || action === 'hour') && state.screen === 0 && state.draft) {
    return { ...state, editing: action }
  }
  if (typeof action !== 'number' || !Number.isInteger(action) || !action) return state
  if (state.editing) {
    const draft = adjust(state.draft, state.editing, action)
    if (draft.length === state.draft.length && draft.repeat === state.draft.repeat && draft.at === state.draft.at) return state
    return { ...state, error: '', draft }
  }
  const screen = Math.max(0, Math.min(2, state.screen + Math.sign(action)))
  return screen === state.screen ? state : { ...state, screen }
}

// The XT sends negative degrees clockwise. Group rapid rotation events into a single page turn.
export function crown() {
  let last = -1000
  let direction = 0
  return (degree, now, editing) => {
    if (!degree || !Number.isFinite(degree)) return 0
    const sign = degree < 0 ? 1 : -1
    const gap = now - last
    if (sign === direction && gap >= 0 && gap < (editing ? 34 : 165)) return 0
    direction = sign
    last = now
    return sign * (editing && Math.abs(degree) >= 45 ? 3 : 1)
  }
}
