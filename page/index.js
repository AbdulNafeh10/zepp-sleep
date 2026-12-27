import { createWidget, widget, align, prop } from '@zos/ui'
import { Sleep, HeartRate, Battery } from '@zos/sensor'
import { snapshot, read } from '../probe/sensors.js'

Page({
  build() {
    const label = (y, size, color) => createWidget(widget.TEXT, {
      x: 50, y, w: 380, h: 50, color, text_size: size,
      align_h: align.CENTER_H, align_v: align.CENTER_V, text: ''
    })
    label(65, 34, 0xffffff).setProperty(prop.TEXT, 'Sleep Probe')
    const status = label(145, 30, 0x79dec7)
    const stages = label(200, 28, 0xffffff)
    const pulse = label(250, 26, 0xbdcad2)

    function check() {
      const sleep = read(() => new Sleep())
      const result = snapshot(sleep, Date.now())
      const bpm = read(() => new HeartRate().getLast())
      const battery = read(() => new Battery().getCurrent())
      status.setProperty(prop.TEXT, ['Awake', 'Asleep'][result.status] || 'Status unavailable')
      stages.setProperty(prop.TEXT, result.stages ? result.stages.length + ' stages' : 'Stages unavailable')
      pulse.setProperty(prop.TEXT, 'Last HR ' + (bpm || '--') + '   Battery ' + (battery == null ? '--' : battery) + '%')
    }

    createWidget(widget.BUTTON, {
      x: 110, y: 322, w: 260, h: 74, radius: 37,
      normal_color: 0x79dec7, press_color: 0x49b6a2, color: 0x071513,
      text_size: 28, text: 'Check sensors', click_func: check
    })
    check()
  }
})
