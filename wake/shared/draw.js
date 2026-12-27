import { align, createWidget, deleteWidget, event, widget } from '@zos/ui'
import { scene } from '../face.js'

const px = Math.round

// Use the same scene on the 480px display and inside the firmware's card bounds.
export function renderer(send, width = 480, height = 480) {
  let controls = []
  let previous = []
  let scale = 1
  function make(item, surface) {
    const x = px((width - scale * 480) / 2 + item.x * scale)
    const y = px((height - scale * (surface === 'card' ? 240 : 480)) / 2 + item.y * scale)
    const w = px(item.w * scale)
    const h = px(item.h * scale)
    const rect = { x, y, w, h }
    const touch = surface === 'watch' ? item.tap : 'open'
    let control
    if (item.type === 'image') {
      control = createWidget(widget.IMG, {
        ...rect, src: item.name + '.png', auto_scale: true, auto_scale_obj_fit: true
      })
    } else if (item.type === 'box') {
      control = createWidget(widget.FILL_RECT, { ...rect, angle: 0, radius: item.radius, color: item.color })
    } else if (item.type === 'label') {
      control = createWidget(widget.TEXT, {
        ...rect, text: item.text, text_size: px(item.size * scale), color: item.color,
        font: item.size >= 46 ? 'fonts/Display.ttf' : 'fonts/Interface.ttf',
        char_space: px((item.size >= 70 ? -3 : 0) * scale),
        align_h: align.CENTER_H, align_v: align.CENTER_V
      })
    } else {
      control = createWidget(widget.BUTTON, {
        ...rect, normal_src: item.name + 'up.png', press_src: item.name + 'down.png',
        font: 'fonts/Interface.ttf', text_size: item.size, color: item.color, text: '     ' + item.text,
        click_func: () => send(item.tap)
      })
      return control
    }
    if (touch != null) control.addEventListener(event.CLICK_UP, () => send(touch))
    return control
  }

  return (state, surface = 'watch') => {
    scale = Math.min(width / 480, height / (surface === 'card' ? 240 : 480))
    const items = scene(state, surface)
    // Keep the shared backdrop during crown turns. The foreground replaces only changed layers.
    let first = 0
    while (first < items.length && first < previous.length &&
           JSON.stringify(items[first]) === JSON.stringify(previous[first])) first++
    for (let i = controls.length - 1; i >= first; i--) deleteWidget(controls[i])
    controls.length = first
    for (let i = first; i < items.length; i++) controls.push(make(items[i], surface))
    previous = items
  }
}
