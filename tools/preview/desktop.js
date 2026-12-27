const $ = selector => document.querySelector(selector)
const dial = $('#dial')
const note = $('#note')
const knob = $('#knob')
const stepper = crown()
const stepButtons = [...document.querySelectorAll('[data-step]')]
const tabs = [...document.querySelectorAll('[data-surface]')]
const key = 'zepp-sleep-preview-plan'
let surface = 'watch'
let state = openPlan(recall())
let position = 0
let pointer
let ignoreClick = false

function recall() {
  try { return parsePlan(localStorage.getItem(key)) } catch { return parsePlan(null) }
}

function save(plan) {
  try { localStorage.setItem(key, JSON.stringify(plan)) } catch { return false }
  return true
}

function fit() {
  const main = $('main').getBoundingClientRect()
  const scale = Math.min((main.width - 20) / 629, (main.height - 18) / 588, 1.26)
  document.documentElement.style.setProperty('--scale', Math.max(.28, scale))
}
function color(n) {
  return '#' + ('000000' + n.toString(16)).slice(-6)
}
function display() {
  const fragment = document.createDocumentFragment()
  let area = fragment
  if (surface === 'card') {
    const tray = document.createElement('div')
    tray.className = 'tray'
    tray.innerHTML = '<span>Shortcuts</span><div class="shortcut"><div style="width:480px;height:240px;transform:scale(.804);transform-origin:top left;position:relative"></div></div><div class="chev">⌄</div>'
    fragment.appendChild(tray)
    area = tray.querySelector('.shortcut > div')
  }
  for (const item of scene(state, surface)) {
    const node = document.createElement(item.type === 'image' ? 'img' : item.type === 'button' ? 'button' : 'div')
    node.className = 'part'
    Object.assign(node.style, {
      left: item.x + 'px', top: item.y + 'px',
      width: item.w + 'px', height: item.h + 'px'
    })
    if (item.type === 'image') {
      node.src = images[item.name]
      node.alt = ''
      node.draggable = false
    } else if (item.type === 'box') {
      node.style.background = color(item.color)
      node.style.borderRadius = item.radius + 'px'
    } else {
      node.style.color = color(item.color)
      node.style.fontSize = item.size + 'px'
      node.style.fontFamily = item.size >= 46 ? 'Display' : 'Interface'
      node.style.letterSpacing = item.size >= 70 ? '-3px' : '0px'
      node.textContent = item.text
      if (item.type === 'button') {
        node.style.backgroundImage = 'url(' + images[item.name + 'up'] + ')'
      }
    }
    if (surface === 'watch' && item.tap != null) {
      node.classList.add('hand')
      node.dataset.tap = String(item.tap)
    }
    area.appendChild(node)
  }
  dial.replaceChildren(fragment)
  dial.style.cursor = surface === 'watch' ? 'default' : 'pointer'
  const browsing = surface === 'watch'
  const editing = state.editing
  $('#control').style.visibility = browsing ? 'visible' : 'hidden'
  $('#hint').textContent = editing ? 'Turn the crown to adjust' : 'Scroll to turn the crown'
  note.textContent = !browsing ? 'Tap to open Zepp Sleep' : editing ?
    (state.screen === 0 ? 'Tap hours or minutes to switch' : 'Tap Save to keep your changes') :
    'Tap to edit   ·   Swipe up or down to browse'
  for (const button of stepButtons) {
    const step = Number(button.dataset.step)
    button.disabled = !browsing || state === change(state, step, () => false)
  }
  for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.surface === surface))
  dial.setAttribute('aria-label', [surface, titles[state.screen], formatTime(state.plan.at), range(state.plan), repeats[state.plan.repeat]].join(', '))
  knob.setAttribute('aria-disabled', String(!browsing))
}

function dispatch(action) {
  if (surface !== 'watch') return
  const next = change(state, action, save)
  if (next === state) return
  const step = typeof action === 'number' ? Math.sign(action) : 0
  state = next
  display()
  if (step) {
    position += 3 * step
    knob.style.setProperty('--turn', position + 'px')
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dial.animate([{ transform: 'translateY(' + step * 12 + 'px)', opacity: .76 }, { transform: 'none', opacity: 1 }], { duration: 130, easing: 'ease-out' })
    }
  }
}

function switchTo(value) {
  surface = value
  state = openPlan(state.plan)
  display()
}
for (const tab of tabs) tab.onclick = () => switchTo(tab.dataset.surface)
for (const button of stepButtons) button.onclick = () => dispatch(+button.dataset.step)
$('#reset').onclick = () => {
  try { localStorage.removeItem(key) } catch {}
  state = openPlan({ ...initial })
  switchTo('watch')
}
$('#back').onclick = () => state.editing ? dispatch('back') : switchTo('watch')
dial.onclick = e => {
  if (ignoreClick) return
  if (surface !== 'watch') return switchTo('watch')
  const tap = e.target.dataset.tap
  if (tap) dispatch(/^[-+]?\d+$/.test(tap) ? Number(tap) : tap)
}
window.addEventListener('wheel', e => {
  if (e.ctrlKey || !e.deltaY) return
  e.preventDefault()
  if (surface !== 'watch') return
  const delta = stepper(-Math.sign(e.deltaY) * 12, performance.now(), !!state.editing)
  if (delta) dispatch(delta)
}, { passive: false })
window.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    dispatch(e.key === 'ArrowDown' ? 1 : -1)
  }
  if (e.key === 'Escape' || e.key === 'Backspace') {
    e.preventDefault()
    $('#back').click()
  }
  if (e.key === 'Enter' && !e.target.closest('button') && e.target !== knob) dispatch(state.editing ? 'save' : 'edit')
})
for (const node of [knob, dial]) {
  node.onpointerdown = e => {
    ignoreClick = false
    pointer = { y: e.clientY, x: e.clientX, crown: node === knob, id: e.pointerId }
    if (pointer.crown) node.setPointerCapture(e.pointerId)
  }
}
window.onpointermove = e => {
  if (!pointer || pointer.id !== e.pointerId) return
  const dy = e.clientY - pointer.y
  if (pointer.crown && Math.abs(dy) >= 16) {
    ignoreClick = true
    pointer.y = e.clientY
    dispatch(Math.sign(dy))
  }
  if (!pointer.crown && Math.abs(dy) > 11) ignoreClick = true
}
window.onpointerup = e => {
  if (!pointer || pointer.id !== e.pointerId) return
  const dx = e.clientX - pointer.x
  const dy = e.clientY - pointer.y
  if (!pointer.crown && surface === 'watch') {
    if (Math.abs(dy) > 29 && Math.abs(dy) > Math.abs(dx)) dispatch(dy < 0 ? 1 : -1)
    else if (dx > 55 && state.editing) { ignoreClick = true; dispatch('back') }
  }
  pointer = null
}
window.onpointercancel = () => { pointer = null }
knob.onclick = e => {
  if (!e.detail || !ignoreClick) dispatch(state.editing ? 'save' : 'edit')
}
knob.onkeydown = e => {
  if (e.key === 'Enter' || e.key === ' ') knob.click()
}
window.onresize = fit
fit()
display()
